import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { useLanguage } from '../language/LanguageProvider';
import { format, isValid, parseISO } from 'date-fns';

const safeFormat = (dateInput) => {
    if (!dateInput) return 'N/A';
    try {
        const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
        return isValid(date) ? format(date, 'dd/MM/yyyy') : 'N/A';
    } catch {
        return 'N/A';
    }
};

const CURRENCIES = ['USD', 'THB', 'ILS'];

export default function ExchangeRateManager() {
    const { user } = useAuth();
    const { t, isRTL } = useLanguage();
    const [rates, setRates] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [newRate, setNewRate] = useState({
        base_currency: 'USD',
        target_currency: 'THB',
        rate: '',
        effective_date: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        loadRates();
    }, []);

    const loadRates = async () => {
        setIsLoading(true);
        try {
            const ratesData = await base44.entities.ExchangeRate.list('-effective_date');
            setRates(ratesData);
        } catch (error) {
            console.error("Error loading exchange rates:", error);
        }
        setIsLoading(false);
    };

    const handleInputChange = (field, value) => {
        setNewRate(prev => ({ ...prev, [field]: value }));
    };

    const handleAddRate = async (e) => {
        e.preventDefault();
        if (!newRate.rate || newRate.base_currency === newRate.target_currency) {
            alert(t('errorAddingRate'));
            return;
        }

        try {
            await base44.entities.ExchangeRate.create({
                ...newRate,
                rate: parseFloat(newRate.rate),
                set_by: user.full_name || user.username,
                is_active: true,
            });
            alert(t('rateAddedSuccessfully'));
            setNewRate({
                base_currency: 'USD',
                target_currency: 'THB',
                rate: '',
                effective_date: new Date().toISOString().split('T')[0]
            });
            loadRates();
        } catch (error) {
            console.error("Error adding exchange rate:", error);
            alert(t('errorAddingRate'));
        }
    };
    
    const handleDeleteRate = async (rateId) => {
        if (window.confirm(t('confirmDeleteRate'))) {
            try {
                await base44.entities.ExchangeRate.delete(rateId);
                loadRates();
            } catch (error) {
                console.error("Error deleting rate:", error);
            }
        }
    };

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="md:col-span-1">
                <Card>
                    <CardHeader>
                        <CardTitle className={isRTL ? "text-right" : "text-left"}>{t('addExchangeRate')}</CardTitle>
                        <CardDescription className={isRTL ? "text-right" : "text-left"}>{t('ratesUpdateAutomatically')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleAddRate} className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'}>
                            <div className="flex gap-2 items-end">
                                <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('fromCurrency')}</label>
                                    <Select value={newRate.base_currency} onValueChange={(v) => handleInputChange('base_currency', v)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>{CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('toCurrency')}</label>
                                    <Select value={newRate.target_currency} onValueChange={(v) => handleInputChange('target_currency', v)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>{CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className={isRTL ? 'text-right' : 'text-left'}>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('rate')}</label>
                                <Input type="number" step="0.0001" value={newRate.rate} onChange={(e) => handleInputChange('rate', e.target.value)} required />
                            </div>
                            <div className={isRTL ? 'text-right' : 'text-left'}>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t('effectiveDate')}</label>
                                <Input type="date" value={newRate.effective_date} onChange={(e) => handleInputChange('effective_date', e.target.value)} required />
                            </div>
                            <Button type="submit" className="w-full bg-green-600 hover:bg-green-700">
                                <Plus className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} /> {t('addRate')}
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>
            <div className="md:col-span-2">
                <Card>
                    <CardHeader>
                        <CardTitle className={isRTL ? "text-right" : "text-left"}>{t('currentRates')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className={isRTL ? "text-right" : "text-left"}>{t('date')}</TableHead>
                                    <TableHead className={isRTL ? "text-right" : "text-left"}>{t('currencyPair')}</TableHead>
                                    <TableHead className={isRTL ? "text-right" : "text-left"}>{t('rate')}</TableHead>
                                    <TableHead className={isRTL ? "text-right" : "text-left"}>{t('setBy')}</TableHead>
                                    <TableHead></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow><TableCell colSpan="5" className="text-center">{t('loading')}</TableCell></TableRow>
                                ) : rates.map(rate => (
                                    <TableRow key={rate.id}>
                                        <TableCell className={isRTL ? "text-right" : "text-left"}>{safeFormat(rate.effective_date)}</TableCell>
                                        <TableCell className={isRTL ? "text-right" : "text-left"}>{rate.base_currency} / {rate.target_currency}</TableCell>
                                        <TableCell className={`font-mono ${isRTL ? "text-right" : "text-left"}`}>{rate.rate}</TableCell>
                                        <TableCell className={isRTL ? "text-right" : "text-left"}>{rate.set_by}</TableCell>
                                        <TableCell>
                                            <Button variant="ghost" size="icon" onClick={() => handleDeleteRate(rate.id)}>
                                                <Trash2 className="w-4 h-4 text-red-500"/>
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}