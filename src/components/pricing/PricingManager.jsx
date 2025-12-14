import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../language/LanguageProvider';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Loader2, AlertTriangle, CheckCircle, Upload, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

export default function PricingManager({ key: propKey, contractEntity, pricingEntity, itemEntity, itemType, title }) {
    const { t } = useLanguage();
    const [contracts, setContracts] = useState([]);
    const [items, setItems] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [contractsData, itemsData] = await Promise.all([
                contractEntity.list('-created_date'),
                itemEntity.list()
            ]);
            setContracts(contractsData);
            setItems(itemsData.reduce((acc, item) => ({...acc, [item.id]: item.name }), {}));
        } catch (err) {
            console.error("Error loading pricing manager data:", err);
            setError(t('errorLoadingContracts'));
        } finally {
            setLoading(false);
        }
    }, [contractEntity, itemEntity, t]);

    useEffect(() => {
        loadData();
    }, [loadData, propKey]);

    const getItemName = (id) => items[id] || t('unknown');

    const statusIcons = {
        completed: <CheckCircle className="inline-block h-4 w-4 text-green-500 mr-1 ml-1" />,
        processing: <Loader2 className="inline-block h-4 w-4 animate-spin text-blue-500 mr-1 ml-1" />,
        error: <AlertTriangle className="inline-block h-4 w-4 text-red-500 mr-1 ml-1" />,
        uploaded: <Upload className="inline-block h-4 w-4 text-gray-500 mr-1 ml-1" />
    };

    const handleDeleteContract = async (contractId) => {
        if (!window.confirm(t('confirmDelete'))) {
            return;
        }

        setLoading(true);
        try {
            console.log('🗑️ Deleting contract:', contractId);
            
            // Delete all pricing data associated with this contract using the backend
            if (pricingEntity) {
                console.log('📋 Fetching pricing records for contract:', contractId);
                const pricingRecords = await pricingEntity.filter({ contract_id: contractId });
                console.log('✅ Found', pricingRecords.length, 'pricing records to delete');
                
                // Delete all pricing records
                for (const record of pricingRecords) {
                    await pricingEntity.delete(record.id);
                }
                console.log('✅ Deleted all pricing records');
            }
            
            // Delete the contract itself
            await contractEntity.delete(contractId);
            console.log('✅ Deleted contract');
            
            // Reload data
            await loadData();
            alert(t('contractDeletedSuccessfully') || 'החוזה נמחק בהצלחה');
        } catch (err) {
            console.error('❌ Error deleting contract:', err);
            alert((t('errorDeletingContract') || 'שגיאה במחיקת החוזה') + ': ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card>
            <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
            <CardContent>
                {loading ? (
                    <div className="flex justify-center items-center h-24"><Loader2 className="h-8 w-8 animate-spin" /></div>
                ) : error ? (
                    <div className="text-red-600"><AlertTriangle className="inline mr-2 ml-2" />{error}</div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('contractName')}</TableHead>
                                <TableHead>{t(itemType)}</TableHead>
                                <TableHead>{t('uploadDate')}</TableHead>
                                <TableHead>{t('status')}</TableHead>
                                <TableHead>{t('actions')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {contracts.length > 0 ? contracts.map(c => (
                                <TableRow key={c.id}>
                                    <TableCell>{c.contract_name}</TableCell>
                                    <TableCell>{getItemName(c[`${itemType}_id`])}</TableCell>
                                    <TableCell>{format(new Date(c.created_date), 'dd/MM/yyyy')}</TableCell>
                                    <TableCell className="flex items-center">
                                        {statusIcons[c.processing_status] || statusIcons.uploaded}
                                        {t(c.processing_status || 'uploaded')}
                                    </TableCell>
                                    <TableCell>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleDeleteContract(c.id)}
                                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            )) : (
                                <TableRow><TableCell colSpan="5" className="text-center">{t('noContractsUploaded')}</TableCell></TableRow>
                            )}
                        </TableBody>
                    </Table>
                )}
            </CardContent>
        </Card>
    );
}