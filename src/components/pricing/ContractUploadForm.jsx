import React, { useState, useEffect } from 'react';
import { useLanguage } from '../language/LanguageProvider';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Upload, Loader2, CheckCircle, AlertTriangle, FileText, Brain, PlusCircle } from 'lucide-react';
import { format } from 'date-fns';

const getPricingSchema = (itemType) => {
    if (itemType === 'hotel') {
        return {
            type: "object",
            properties: {
                pricing_data: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            room_type: { type: "string" },
                            start_date: { type: "string", format: "date" },
                            end_date: { type: "string", format: "date" },
                            net_price: { type: "number" },
                            sale_price: { type: "number" }
                        },
                        required: ["room_type", "start_date", "end_date", "net_price", "sale_price"]
                    }
                }
            }
        };
    }
    // Schema for Attraction and others
    return {
        type: "object",
        properties: {
            pricing_data: {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        participant_type: { "type": "string", "enum": ["adult", "child", "infant"] },
                        net_price: { "type": "number" },
                        sale_price: { "type": "number" }
                    },
                    required: ["participant_type", "net_price", "sale_price"]
                }
            }
        }
    };
};

export default function ContractUploadForm({ contractEntity, itemEntity, itemType, onUploadSuccess, title, itemNameLabel, selectItemPlaceholder, addNewItemText, newItemNamePlaceholder, destinations }) {
    const { t, isRTL } = useLanguage();
    const [contractFile, setContractFile] = useState(null);
    const [items, setItems] = useState([]);
    const [selectedItemId, setSelectedItemId] = useState('');
    const [newItemName, setNewItemName] = useState('');
    const [newItemDestId, setNewItemDestId] = useState('');
    const [isAddingNew, setIsAddingNew] = useState(false);
    const [contractName, setContractName] = useState('');
    const [contractType, setContractType] = useState('contract');
    const [status, setStatus] = useState('idle');
    const [progress, setProgress] = useState(0);
    const [errorMessage, setErrorMessage] = useState('');
    const [extractedData, setExtractedData] = useState(null);

    useEffect(() => {
        const loadItems = async () => {
            if (itemEntity) {
                const data = await itemEntity.list();
                setItems(data);
            }
        };
        loadItems();
    }, [itemEntity]);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) setContractFile(file);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // בדיקת שדות חסרים - עם בדיקה מיוחדת ליעד במלון חדש
        if (!contractFile || !contractName) {
            setErrorMessage('חסרים שדות חובה: קובץ או שם חוזה');
            setStatus('error');
            return;
        }
        
        if (!selectedItemId && !newItemName) {
            setErrorMessage('יש לבחור פריט קיים או להוסיף חדש');
            setStatus('error');
            return;
        }
        
        if (isAddingNew && !newItemName) {
            setErrorMessage('יש להזין שם לפריט החדש');
            setStatus('error');
            return;
        }
        
        // בדיקה מיוחדת למלון חדש - חייב יעד
        if (isAddingNew && itemType === 'hotel' && !newItemDestId) {
            setErrorMessage('יש לבחור יעד למלון החדש');
            setStatus('error');
            return;
        }

        setStatus('uploading');
        setProgress(20);
        setErrorMessage('');
        setExtractedData(null);
        
        let newContract = null;

        try {
            let currentItemId = selectedItemId;
            if (isAddingNew) {
                console.log('Creating new item:', { name: newItemName, destination_id: newItemDestId, itemType });
                const newItemData = { name: newItemName };
                
                // רק למלונות צריך destination_id ו-star_rating (שדה חובה)
                if (itemType === 'hotel') {
                    if (!newItemDestId) {
                        throw new Error('חסר יעד למלון החדש');
                    }
                    newItemData.destination_id = newItemDestId;
                    newItemData.star_rating = 3; // ברירת מחדל - ניתן לעדכן אחר כך
                }
                
                const newItem = await itemEntity.create(newItemData);
                console.log('Created new item:', newItem);
                currentItemId = newItem.id;
            }

            const uploadResult = await base44.integrations.Core.UploadFile({ file: contractFile });
            const file_url = uploadResult.file_url;
            setProgress(40);

            newContract = await contractEntity.create({
                [`${itemType}_id`]: currentItemId,
                contract_name: contractName,
                file_url: file_url,
                processing_status: 'processing'
            });
            setProgress(60);
            setStatus('processing');

            console.log('Invoking extractContractWithGemini...');
            const extractionResult = await base44.functions.invoke('extractContractWithGemini', { 
                file_url, 
                item_type: itemType,
                contract_type: contractType
            });
            
            console.log('Extraction result:', extractionResult);
            
            if (extractionResult.data?.status === 'success' && extractionResult.data?.output?.pricing_data) {
                
                let pricingPayload = [];
                if (itemType === 'hotel') {
                    pricingPayload = extractionResult.data.output.pricing_data.map(p => {
                        console.log('📝 Processing pricing record:', p.room_type, 'Early Bird:', p.early_bird_discounts);
                        return {
                            [`${itemType}_id`]: currentItemId,
                            contract_id: newContract.id,
                            room_type: p.room_type,
                            start_date: p.start_date,
                            end_date: p.end_date,
                            net_price_per_night: p.net_price,
                            sale_price_per_night: p.sale_price,
                            price_type: contractType,
                            promotion_name: contractType === 'contract' ? null : (contractName || 'מבצע מיוחד'),
                            early_bird_discounts: p.early_bird_discounts || [],
                            minimum_nights_discount: p.minimum_nights_discount || null,
                            extra_charges: p.extra_charges || null,
                            blackout_dates: extractionResult.data.output.blackout_dates || [],
                            surcharges: extractionResult.data.output.surcharges || [],
                            special_conditions: extractionResult.data.output.special_conditions || ''
                        };
                    });
                } else { // Attraction and others using the new schema
                    pricingPayload = extractionResult.data.output.pricing_data.map(p => ({
                        [`${itemType}_id`]: currentItemId,
                        contract_id: newContract.id,
                        participant_type: p.participant_type,
                        net_price: p.net_price,
                        sale_price: p.sale_price,
                    }));
                }
                
                // This entity is now dynamic
                let PricingEntityClass;
                if(itemType === 'hotel') {
                    const { HotelPricing } = await import('@/api/entities');
                    PricingEntityClass = HotelPricing;
                } else if (itemType === 'attraction') {
                    const { AttractionPricing } = await import('@/api/entities');
                    PricingEntityClass = AttractionPricing;
                }

                if(PricingEntityClass && PricingEntityClass.bulkCreate) {
                     await PricingEntityClass.bulkCreate(pricingPayload);
                } else if (PricingEntityClass) {
                    // Fallback to individual creates
                    for(const payload of pricingPayload) {
                        await PricingEntityClass.create(payload);
                    }
                } else {
                    throw new Error(`No pricing entity found for item type: ${itemType}`);
                }

                // **Link to main entity for attractions**
                if (itemType === 'attraction') {
                    const adultPrice = extractionResult.output.pricing_data.find(p => p.participant_type === 'adult');
                    const childPrice = extractionResult.output.pricing_data.find(p => p.participant_type === 'child');
                    
                    const updateData = {};
                    if(adultPrice) {
                        updateData.price_adult = adultPrice.sale_price;
                        updateData.net_price_adult = adultPrice.net_price;
                    }
                    if(childPrice) {
                        updateData.price_child = childPrice.sale_price;
                        updateData.net_price_child = childPrice.net_price;
                    }

                    if(Object.keys(updateData).length > 0) {
                        await itemEntity.update(currentItemId, updateData);
                    }
                }

                await contractEntity.update(newContract.id, { 
                    processing_status: 'completed',
                    ai_extraction_log: JSON.stringify(extractionResult.data.output)
                });

                // **Smart room type matching - שימוש בשמות קיימים**
                if (itemType === 'hotel') {
                    const currentHotel = await itemEntity.get(currentItemId);
                    const existingRoomTypes = currentHotel.room_types || [];
                    
                    // פונקציה למציאת התאמה קרובה
                    const findMatchingRoomType = (newName, existingTypes) => {
                        const normalize = (str) => str.toLowerCase().replace(/[^a-z0-9]/g, '');
                        const newNormalized = normalize(newName);
                        
                        // חיפוש התאמה מדויקת תחילה
                        const exactMatch = existingTypes.find(existing => normalize(existing) === newNormalized);
                        if (exactMatch) return exactMatch;
                        
                        // חיפוש התאמה חלקית (אם השם החדש מכיל את הישן או להיפך)
                        const partialMatch = existingTypes.find(existing => {
                            const existingNorm = normalize(existing);
                            return newNormalized.includes(existingNorm) || existingNorm.includes(newNormalized);
                        });
                        
                        return partialMatch || newName.trim();
                    };
                    
                    // מיפוי שמות חדרים חדשים לקיימים
                    const mappedRoomTypes = extractionResult.data.output.pricing_data.map(p => 
                        findMatchingRoomType(p.room_type, existingRoomTypes)
                    );
                    
                    // איחוד והסרת כפילויות
                    const uniqueRoomTypes = [...new Set([...existingRoomTypes, ...mappedRoomTypes])];
                    
                    console.log('🏨 Smart room type matching:', {
                        existing: existingRoomTypes,
                        extracted: extractionResult.data.output.pricing_data.map(p => p.room_type),
                        matched: mappedRoomTypes,
                        final: uniqueRoomTypes
                    });
                    
                    // עדכון שמות החדרים ב-pricing records לפני שמירה
                    pricingPayload = pricingPayload.map((p, idx) => ({
                        ...p,
                        room_type: mappedRoomTypes[idx]
                    }));
                    
                    await itemEntity.update(currentItemId, { room_types: uniqueRoomTypes });
                }

                setExtractedData(extractionResult.data.output.pricing_data);
                setStatus('completed');
                setProgress(100);
                onUploadSuccess();
            } else {
                throw new Error(extractionResult.data?.details || t('errorAIExtraction'));
            }

        } catch (error) {
            console.error('Processing error:', error);
            console.error('Error details:', error);
            setErrorMessage(error.message || 'Unknown error occurred');
            setStatus('error');
            
            // Update contract status to error
            if (newContract?.id) {
                try {
                    await contractEntity.update(newContract.id, { 
                        processing_status: 'error',
                        ai_extraction_log: JSON.stringify({ error: error.message, stack: error.stack })
                    });
                } catch (updateErr) {
                    console.error('Failed to update contract status:', updateErr);
                }
            }
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Brain className="w-6 h-6" /> {title}
                </CardTitle>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-2">
                        <label className="font-medium">{itemNameLabel}</label>
                        {isAddingNew ? (
                            <div className="space-y-3 p-3 bg-gray-50 rounded-lg border">
                                <Input
                                    placeholder={newItemNamePlaceholder}
                                    value={newItemName}
                                    onChange={(e) => setNewItemName(e.target.value)}
                                    required
                                />
                                {destinations && destinations.length > 0 && (
                                    <div>
                                        <label className="text-sm font-medium mb-1 block text-red-600">יעד (חובה) *</label>
                                        <Select value={newItemDestId} onValueChange={setNewItemDestId} required>
                                            <SelectTrigger className={!newItemDestId ? 'border-red-300' : ''}>
                                                <SelectValue placeholder="בחר יעד למלון" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {destinations.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                                <Button type="button" variant="link" size="sm" onClick={() => setIsAddingNew(false)}>{t('backToSelectItem')}</Button>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <Input
                                    type="text"
                                    placeholder={`חיפוש ${itemNameLabel.toLowerCase()}...`}
                                    onChange={(e) => {
                                        const searchTerm = e.target.value.toLowerCase();
                                        const filtered = items.filter(item => 
                                            item.name.toLowerCase().includes(searchTerm)
                                        );
                                        if (filtered.length === 1) {
                                            setSelectedItemId(filtered[0].id);
                                        }
                                    }}
                                    className="mb-2"
                                />
                                <Select onValueChange={setSelectedItemId} value={selectedItemId}>
                                    <SelectTrigger><SelectValue placeholder={selectItemPlaceholder} /></SelectTrigger>
                                    <SelectContent>
                                        {items.map(item => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                                <Button type="button" variant="link" size="sm" className="mt-1" onClick={() => setIsAddingNew(true)}>
                                    <PlusCircle className="w-4 h-4 mr-2 ml-2" />
                                    {addNewItemText}
                                </Button>
                            </div>
                            )}
                            </div>

                            <div className="space-y-2">
                            <label className="font-medium">{t('contractType') || 'סוג החוזה'}</label>
                            <Select value={contractType} onValueChange={setContractType}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="contract">{t('regularContract') || 'חוזה רגיל'}</SelectItem>
                                <SelectItem value="promotion">{t('promotion') || 'מבצע'}</SelectItem>
                                <SelectItem value="limited_time_promotion">{t('limitedTimePromotion') || 'מבצע מוגבל בזמן'}</SelectItem>
                            </SelectContent>
                            </Select>
                            </div>

                            <Input
                            placeholder={t('contractNamePlaceholder')}
                            value={contractName}
                            onChange={(e) => setContractName(e.target.value)}
                            required
                            />

                    <div className="mt-2 flex justify-center rounded-lg border border-dashed px-6 py-10">
                        <div className="text-center">
                            <FileText className="mx-auto h-12 w-12 text-gray-300" />
                            <div className="mt-4 flex text-sm justify-center">
                                <label htmlFor="file-upload" className="relative cursor-pointer rounded-md font-semibold text-indigo-600 hover:text-indigo-500">
                                    <span>{t('uploadAFile')}</span>
                                    <input id="file-upload" type="file" className="sr-only" onChange={handleFileChange} />
                                </label>
                                <p className="pl-1 pr-1">{t('orDragAndDrop')}</p>
                            </div>
                            <p className="text-xs text-gray-600">{t('fileTypesSupport')}</p>
                            {contractFile && <p className="text-sm text-green-600 mt-2">{contractFile.name}</p>}
                        </div>
                    </div>

                    <Button type="submit" className="w-full" disabled={status.includes('ing')}>
                        {status.includes('ing') ? <Loader2 className="animate-spin" /> : <Upload />}
                        {t('startAIProcessing')}
                    </Button>
                </form>
                
                {status === 'uploading' && (
                    <div className="mt-4">
                        <Progress value={progress} className="h-2" />
                        <p className="text-sm text-center mt-2 text-gray-600">{t('uploadingFile')}</p>
                    </div>
                )}
                
                {status === 'processing' && (
                    <div className="mt-4">
                        <Progress value={progress} className="h-2" />
                        <p className="text-sm text-center mt-2 text-gray-600">{t('processingContract')}</p>
                    </div>
                )}
                
                {status === 'completed' && extractedData && (
                    <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
                        <div className="flex items-center gap-2 mb-2">
                            <CheckCircle className="w-5 h-5 text-green-600" />
                            <p className="font-semibold text-green-800">{t('extractionComplete')}</p>
                        </div>
                        <p className="text-sm text-gray-600">
                            {t('extracted')} {extractedData.length} {t('pricingRecords')}
                        </p>
                    </div>
                )}
                
                {status === 'error' && errorMessage && (
                    <div className="mt-4 p-4 bg-red-50 rounded-lg border border-red-200">
                        <div className="flex items-center gap-2 mb-2">
                            <AlertTriangle className="w-5 h-5 text-red-600" />
                            <p className="font-semibold text-red-800">{t('processingError')}</p>
                        </div>
                        <p className="text-sm text-gray-700">{errorMessage}</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}