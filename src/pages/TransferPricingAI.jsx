export const isPublic = false;

import React, { useState, useEffect, useCallback } from 'react';
import { TransferContract } from '@/api/entities';
import { UploadFile, ExtractDataFromUploadedFile } from '@/api/integrations';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Upload, Loader2, CheckCircle, AlertTriangle, FileText, Brain, Car } from 'lucide-react';
import { useLanguage } from '../components/language/LanguageProvider';
import { format } from 'date-fns';
import { TransferPricing } from '@/api/entities';

const pricingSchema = {
    "type": "object",
    "properties": {
        "pricing_data": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "vehicle_type": { "type": "string" },
                    "max_passengers": { "type": "number" },
                    "net_price": { "type": "number" },
                    "sale_price": { "type": "number" }
                },
                "required": ["vehicle_type", "max_passengers", "net_price", "sale_price"]
            }
        }
    }
};

const ContractUploadForm = ({ contractEntity, onUploadSuccess, title, itemNameLabel, newItemNamePlaceholder }) => {
    const { t } = useLanguage();
    const [contractFile, setContractFile] = useState(null);
    const [itemName, setItemName] = useState('');
    const [contractName, setContractName] = useState('');
    const [status, setStatus] = useState('idle');
    const [progress, setProgress] = useState(0);
    const [errorMessage, setErrorMessage] = useState('');
    const [extractedData, setExtractedData] = useState(null);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setContractFile(file);
            if (!contractName) {
                setContractName(`${t('contractFor')} ${format(new Date(), 'yyyy-MM-dd')}`);
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!itemName || !contractFile || !contractName) {
            setErrorMessage(t('errorMissingFieldsRoute'));
            setStatus('error');
            return;
        }

        setStatus('uploading');
        setProgress(20);
        setErrorMessage('');
        setExtractedData(null);

        try {
            const { file_url } = await UploadFile({ file: contractFile });
            setProgress(40);

            const newContract = await contractEntity.create({
                route_name: itemName,
                contract_name: contractName,
                file_url: file_url,
                processing_status: 'processing'
            });
            setProgress(60);
            setStatus('processing');

            const extractionResult = await ExtractDataFromUploadedFile({
                file_url: file_url,
                json_schema: pricingSchema
            });

            if (extractionResult.status === 'success' && extractionResult.output.pricing_data) {
                 const pricingPayload = extractionResult.output.pricing_data.map(p => ({
                    ...p,
                    route_name: itemName,
                    contract_id: newContract.id,
                 }));

                await TransferPricing.bulkCreate(pricingPayload);

                await contractEntity.update(newContract.id, {
                    pricing_data: extractionResult.output.pricing_data,
                    processing_status: 'completed'
                });

                setExtractedData(extractionResult.output.pricing_data);
                setStatus('success');
                setProgress(100);
                onUploadSuccess();
                
                setContractFile(null);
                setItemName('');
                setContractName('');
            } else {
                throw new Error(extractionResult.details || t('errorAIExtraction'));
            }

        } catch (error) {
            console.error('Processing error:', error);
            setErrorMessage(error.message);
            setStatus('error');
            setProgress(0); 
            onUploadSuccess();
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Car className="w-6 h-6 text-orange-500" />
                    {title}
                </CardTitle>
                <CardDescription>{t('uploadTransferContractSubtitle')}</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="itemName" className="font-medium">{itemNameLabel}</label>
                            <Input
                                id="itemName"
                                value={itemName}
                                onChange={e => setItemName(e.target.value)}
                                placeholder={newItemNamePlaceholder}
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="contractName" className="font-medium">{t('contractName')}</label>
                            <Input
                                id="contractName"
                                value={contractName}
                                onChange={e => setContractName(e.target.value)}
                                placeholder={t('contractNamePlaceholder')}
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="contractFile" className="font-medium">{t('contractFile')}</label>
                        <div className="mt-2 flex justify-center rounded-lg border border-dashed border-gray-900/25 px-6 py-10">
                            <div className="text-center">
                                <FileText className="mx-auto h-12 w-12 text-gray-300" />
                                <div className="mt-4 flex text-sm leading-6 text-gray-600 justify-center">
                                    <label htmlFor="contractFile-upload" className="relative cursor-pointer rounded-md bg-white font-semibold text-indigo-600 focus-within:outline-none focus-within:ring-2 focus-within:ring-indigo-600 focus-within:ring-offset-2 hover:text-indigo-500">
                                        <span>{t('uploadAFile')}</span>
                                        <input
                                            id="contractFile-upload"
                                            name="contractFile"
                                            type="file"
                                            className="sr-only"
                                            onChange={handleFileChange}
                                            accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg"
                                        />
                                    </label>
                                    <p className="pl-1 pr-1">{t('orDragAndDrop')}</p>
                                </div>
                                <p className="text-xs leading-5 text-gray-600">{t('fileTypesSupport')}</p>
                                {contractFile && <p className="text-sm text-green-600 mt-2">{contractFile.name}</p>}
                            </div>
                        </div>
                    </div>

                    <Button
                        type="submit"
                        className="w-full flex items-center gap-2"
                        disabled={status === 'uploading' || status === 'processing'}
                    >
                        {status === 'uploading' || status === 'processing' ? <Loader2 className="animate-spin" /> : <Brain />}
                        {t('startAIProcessing')}
                    </Button>
                </form>

                {(status === 'uploading' || status === 'processing') && (
                    <div className="mt-6 text-center">
                        <p>{status === 'uploading' ? t('uploadingFile') : t('processingContract')}</p>
                        <Progress value={progress} className="w-full mt-2" />
                    </div>
                )}
                {status === 'success' && extractedData && (
                    <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                         <div className="flex items-center gap-2">
                            <CheckCircle className="w-6 h-6 text-green-600" />
                            <h3 className="text-lg font-semibold text-green-800">{t('extractionComplete')}</h3>
                        </div>
                        <Table className="mt-4">
                            <TableHeader><TableRow><TableHead>{t('vehicleType')}</TableHead><TableHead className="text-center">{t('maxPassengers')}</TableHead><TableHead className="text-right">{t('netPrice')}</TableHead><TableHead className="text-right">{t('salePrice')}</TableHead></TableRow></TableHeader>
                            <TableBody>
                                {extractedData.map((item, index) => (
                                    <TableRow key={index}>
                                        <TableCell>{item.vehicle_type}</TableCell>
                                        <TableCell className="text-center">{item.max_passengers}</TableCell>
                                        <TableCell className="text-right">฿{item.net_price.toLocaleString()}</TableCell>
                                        <TableCell className="text-right">฿{item.sale_price.toLocaleString()}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
                 {status === 'error' && (
                    <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                        <div className="flex items-center gap-2">
                            <AlertTriangle className="w-6 h-6 text-red-600" />
                            <h3 className="text-lg font-semibold text-red-800">{t('processingError')}</h3>
                        </div>
                        <p className="mt-2 text-red-700">{errorMessage}</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};

const PricingManager = ({ contractEntity, title }) => {
    const { t } = useLanguage();
    const [contracts, setContracts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadContracts = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const contractsData = await contractEntity.list('-created_date');
            setContracts(contractsData);
        } catch (err) {
            console.error("Error loading contracts:", err);
            setError(t('errorLoadingContracts'));
        } finally {
            setLoading(false);
        }
    }, [contractEntity, t]);

    useEffect(() => {
        loadContracts();
    }, [loadContracts]);

    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent>
                {loading ? (
                    <div className="flex justify-center items-center h-24">
                        <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
                    </div>
                ) : error ? (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
                        <AlertTriangle className="inline mr-2 ml-2" />
                        {error}
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('contractName')}</TableHead>
                                <TableHead>{t('routeName')}</TableHead>
                                <TableHead>{t('uploadDate')}</TableHead>
                                <TableHead>{t('status')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {contracts.length > 0 ? contracts.map(c => (
                                <TableRow key={c.id}>
                                    <TableCell>{c.contract_name}</TableCell>
                                    <TableCell>{c.route_name}</TableCell>
                                    <TableCell>{format(new Date(c.created_date), 'dd/MM/yyyy')}</TableCell>
                                    <TableCell>
                                        {c.processing_status === 'completed' && <CheckCircle className="inline-block h-4 w-4 text-green-500 mr-1 ml-1" />}
                                        {c.processing_status === 'processing' && <Loader2 className="inline-block h-4 w-4 animate-spin text-blue-500 mr-1 ml-1" />}
                                        {c.processing_status === 'failed' && <AlertTriangle className="inline-block h-4 w-4 text-red-500 mr-1 ml-1" />}
                                        {t(c.processing_status || 'uploaded')}
                                    </TableCell>
                                </TableRow>
                            )) : (
                                <TableRow>
                                    <TableCell colSpan="4" className="text-center py-4 text-gray-500">
                                        {t('noContractsUploaded')}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                )}
            </CardContent>
        </Card>
    );
};

export default function TransferPricingAI() {
    const { t, isRTL } = useLanguage();
    const [key, setKey] = useState(0);

    const refreshData = () => {
        setKey(prevKey => prevKey + 1);
    };

    return (
        <div className={`p-6 bg-white min-h-screen ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
             <div className="space-y-8">
                <div>
                    <ContractUploadForm
                        contractEntity={TransferContract}
                        onUploadSuccess={refreshData}
                        title={t('uploadNewContract')}
                        itemNameLabel={t('routeName')}
                        newItemNamePlaceholder={t('newRouteName')}
                    />
                </div>
                <div>
                    <PricingManager
                        key={key}
                        contractEntity={TransferContract}
                        title={t('uploadedContractsHistory')}
                    />
                </div>
            </div>
        </div>
    );
}