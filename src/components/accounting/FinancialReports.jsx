import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowDownCircle, ArrowUpCircle, DollarSign, TrendingUp, TrendingDown, Calendar, FileText } from 'lucide-react';
import { format, parseISO, isValid, isWithinInterval } from 'date-fns';
import { useLanguage } from '../language/LanguageProvider';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

const safeFormat = (dateInput, formatStr = 'dd/MM/yyyy') => {
    if (!dateInput) return 'N/A';
    try {
        const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
        return isValid(date) ? format(date, formatStr) : 'N/A';
    } catch {
        return 'N/A';
    }
};

export default function FinancialReports() {
    const { t, isRTL } = useLanguage();
    const [bookings, setBookings] = useState([]);
    const [payments, setPayments] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [dateFilter, setDateFilter] = useState({
        from: '',
        to: ''
    });
    const [supplierFilter, setSupplierFilter] = useState('all');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setIsLoading(true);
        try {
            const [allBookings, allPayments, allSuppliers] = await Promise.all([
                base44.entities.Booking.list('-created_date'),
                base44.entities.Payment.list('-created_date'),
                base44.entities.Supplier.list()
            ]);
            setBookings(allBookings || []);
            setPayments(allPayments || []);
            setSuppliers(allSuppliers || []);
        } catch (error) {
            console.error("Error loading financial data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const filterByDate = (items, dateField) => {
        if (!dateFilter.from && !dateFilter.to) return items;
        
        return items.filter(item => {
            const itemDate = item[dateField];
            if (!itemDate) return false;
            
            try {
                const date = typeof itemDate === 'string' ? parseISO(itemDate) : new Date(itemDate);
                if (!isValid(date)) return false;
                
                if (dateFilter.from && dateFilter.to) {
                    return isWithinInterval(date, {
                        start: parseISO(dateFilter.from),
                        end: parseISO(dateFilter.to)
                    });
                } else if (dateFilter.from) {
                    const fromDate = parseISO(dateFilter.from);
                    // Compare date part only for "from" filter
                    return date.setHours(0, 0, 0, 0) >= fromDate.setHours(0, 0, 0, 0);
                } else if (dateFilter.to) {
                    const toDate = parseISO(dateFilter.to);
                    // Compare date part only for "to" filter
                    return date.setHours(0, 0, 0, 0) <= toDate.setHours(0, 0, 0, 0);
                }
                return true;
            } catch {
                return false;
            }
        });
    };

    let filteredBookings = filterByDate(bookings, 'created_date');
    let filteredPayments = filterByDate(payments, 'payment_date');

    // Filter by supplier - both payments and bookings that have hotels with this supplier
    if (supplierFilter !== 'all') {
        filteredPayments = filteredPayments.filter(p => p.supplier_id === supplierFilter);
        
        // Filter bookings that have hotels associated with the selected supplier
        const selectedSupplier = suppliers.find(s => s.id === supplierFilter);
        filteredBookings = filteredBookings.filter(booking => {
            if (!booking.hotels_booked || booking.hotels_booked.length === 0) return false;
            return booking.hotels_booked.some(hotel => {
                // Check by supplier_id first
                if (hotel.supplier_id === supplierFilter) return true;
                // Check by supplier_name (case insensitive)
                if (selectedSupplier?.name && hotel.supplier_name?.toLowerCase() === selectedSupplier.name.toLowerCase()) return true;
                // Check if hotel name contains supplier name or vice versa (case insensitive)
                if (selectedSupplier?.name && hotel.hotel_name) {
                    const supplierNameLower = selectedSupplier.name.toLowerCase();
                    const hotelNameLower = hotel.hotel_name.toLowerCase();
                    if (hotelNameLower.includes(supplierNameLower) || supplierNameLower.includes(hotelNameLower)) return true;
                }
                return false;
            });
        });
    }

    const incomingPayments = filteredPayments.filter(p => p.payment_type === 'incoming');
    const outgoingPayments = filteredPayments.filter(p => p.payment_type === 'outgoing');

    const totalIncome = incomingPayments.reduce((sum, p) => {
        const amount = parseFloat(p.amount || 0);
        if (p.currency === 'THB') return sum + amount;
        if (p.currency === 'USD') return sum + (amount * 35);
        if (p.currency === 'ILS') return sum + (amount * 10);
        return sum;
    }, 0);

    const totalExpenses = outgoingPayments.reduce((sum, p) => {
        const amount = parseFloat(p.amount || 0);
        if (p.currency === 'THB') return sum + amount;
        if (p.currency === 'USD') return sum + (amount * 35);
        if (p.currency === 'ILS') return sum + (amount * 10);
        return sum;
    }, 0);

    const netProfit = totalIncome - totalExpenses;

    const totalBookingSales = filteredBookings.reduce((sum, b) => sum + (b.total_sale_amount || 0), 0);
    const totalBookingCosts = filteredBookings.reduce((sum, b) => sum + (b.total_net_amount || 0), 0);
    const bookingProfit = totalBookingSales - totalBookingCosts;

    const currencySymbols = {
        THB: '฿',
        ILS: '₪',
        USD: '$'
    };

    return (
        <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
            <Card>
                <CardHeader>
                    <CardTitle className={`${isRTL ? 'text-right' : 'text-left'} flex items-center gap-2`}>
                        <Calendar className="w-5 h-5" />
                        {t('filterByDate')}
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-3 gap-4">
                        <div>
                            <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('fromDate')}</Label>
                            <Input
                                type="date"
                                value={dateFilter.from}
                                onChange={(e) => setDateFilter({...dateFilter, from: e.target.value})}
                                className={isRTL ? 'text-right' : 'text-left'}
                            />
                        </div>
                        <div>
                            <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('toDate')}</Label>
                            <Input
                                type="date"
                                value={dateFilter.to}
                                onChange={(e) => setDateFilter({...dateFilter, to: e.target.value})}
                                className={isRTL ? 'text-right' : 'text-left'}
                            />
                        </div>
                        <div>
                            <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('filterBySupplier')}</Label>
                            <Select value={supplierFilter} onValueChange={setSupplierFilter}>
                                <SelectTrigger className={isRTL ? 'text-right' : 'text-left'}>
                                    <SelectValue placeholder={t('selectSupplier')} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">{t('allSuppliers')}</SelectItem>
                                    {suppliers.map(supplier => (
                                        <SelectItem key={supplier.id} value={supplier.id}>
                                            {supplier.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    {(dateFilter.from || dateFilter.to || supplierFilter !== 'all') && (
                        <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => {
                                setDateFilter({from: '', to: ''});
                                setSupplierFilter('all');
                            }}
                            className="mt-3"
                        >
                            {t('clearFilters')}
                        </Button>
                    )}
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className={`text-sm font-medium text-gray-600 ${isRTL ? 'text-right' : 'text-left'}`}>{t('income')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between">
                            <ArrowDownCircle className="w-8 h-8 text-green-600" />
                            <div className={isRTL ? 'text-right' : 'text-left'}>
                                <p className="text-2xl font-bold text-green-600">฿{totalIncome.toLocaleString()}</p>
                                <p className="text-xs text-gray-500">{incomingPayments.length} {t('payments')}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className={`text-sm font-medium text-gray-600 ${isRTL ? 'text-right' : 'text-left'}`}>{t('expenses')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between">
                            <ArrowUpCircle className="w-8 h-8 text-red-600" />
                            <div className={isRTL ? 'text-right' : 'text-left'}>
                                <p className="text-2xl font-bold text-red-600">฿{totalExpenses.toLocaleString()}</p>
                                <p className="text-xs text-gray-500">{outgoingPayments.length} {t('payments')}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className={`text-sm font-medium text-gray-600 ${isRTL ? 'text-right' : 'text-left'}`}>{t('netProfit')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between">
                            {netProfit >= 0 ? 
                                <TrendingUp className="w-8 h-8 text-blue-600" /> :
                                <TrendingDown className="w-8 h-8 text-orange-600" />
                            }
                            <div className={isRTL ? 'text-right' : 'text-left'}>
                                <p className={`text-2xl font-bold ${netProfit >= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
                                    ฿{netProfit.toLocaleString()}
                                </p>
                                <p className="text-xs text-gray-500">{t('payments')}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className={`text-sm font-medium text-gray-600 ${isRTL ? 'text-right' : 'text-left'}`}>{t('bookingsProfit')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between">
                            <DollarSign className="w-8 h-8 text-purple-600" />
                            <div className={isRTL ? 'text-right' : 'text-left'}>
                                <p className="text-2xl font-bold text-purple-600">฿{bookingProfit.toLocaleString()}</p>
                                <p className="text-xs text-gray-500">{filteredBookings.length} {t('bookings')}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className={`${isRTL ? 'text-right' : 'text-left'} flex items-center gap-2`}>
                        <ArrowDownCircle className="w-5 h-5 text-green-600" />
                        {t('incomingPayments')} ({incomingPayments.length})
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('date')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('bookingNumber')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('client')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('amount')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('paymentMethod')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('notes')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                <TableRow><TableCell colSpan="6" className="text-center">{t('loading')}</TableCell></TableRow>
                            ) : incomingPayments.length === 0 ? (
                                <TableRow><TableCell colSpan="6" className="text-center text-gray-500">{t('noIncomingPaymentsInPeriod')}</TableCell></TableRow>
                            ) : (
                                incomingPayments.map(payment => (
                                    <TableRow key={payment.id}>
                                       <TableCell className={isRTL ? 'text-right' : 'text-left'}>{safeFormat(payment.payment_date)}</TableCell>
                                       <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-medium`}>
                                           {payment.booking_id ? (
                                               <Link to={createPageUrl(`Bookings?bookingId=${payment.booking_id}`)} className="text-blue-600 hover:underline font-bold">
                                                   #{payment.booking_sequence_number || bookings.find(b => b.id === payment.booking_id)?.booking_sequence_number || payment.booking_number}
                                               </Link>
                                           ) : (
                                               <span className="text-gray-400">-</span>
                                           )}
                                       </TableCell>
                                       <TableCell className={isRTL ? 'text-right' : 'text-left'}>{payment.client_name}</TableCell>
                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-bold text-green-700`}>
                                            {currencySymbols[payment.currency]}{payment.amount?.toLocaleString()}
                                        </TableCell>
                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                            <Badge variant="outline">{t(payment.payment_method)}</Badge>
                                        </TableCell>
                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} text-sm text-gray-600`}>{payment.notes || '-'}</TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className={`${isRTL ? 'text-right' : 'text-left'} flex items-center gap-2`}>
                        <ArrowUpCircle className="w-5 h-5 text-red-600" />
                        {t('outgoingPayments')} ({outgoingPayments.length})
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('date')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('bookingNumber')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('voucherNumber')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('supplier')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('amount')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('paymentMethod')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('notes')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                <TableRow><TableCell colSpan="7" className="text-center">{t('loading')}</TableCell></TableRow>
                            ) : outgoingPayments.length === 0 ? (
                                <TableRow><TableCell colSpan="7" className="text-center text-gray-500">{t('noOutgoingPaymentsInPeriod')}</TableCell></TableRow>
                            ) : (
                                outgoingPayments.map(payment => (
                                    <TableRow key={payment.id}>
                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>{safeFormat(payment.payment_date)}</TableCell>
                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-medium`}>
                                            {payment.booking_id ? (
                                                <Link to={createPageUrl(`Bookings?bookingId=${payment.booking_id}`)} className="text-blue-600 hover:underline font-bold">
                                                    #{payment.booking_sequence_number || bookings.find(b => b.id === payment.booking_id)?.booking_sequence_number || payment.booking_number}
                                                </Link>
                                            ) : (
                                                <span className="text-gray-400">-</span>
                                            )}
                                        </TableCell>
                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                            <Badge variant="outline">{payment.voucher_number || '-'}</Badge>
                                        </TableCell>
                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>{payment.supplier_name || '-'}</TableCell>
                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-bold text-red-700`}>
                                            {currencySymbols[payment.currency]}{payment.amount?.toLocaleString()}
                                        </TableCell>
                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                            <Badge variant="outline">{t(payment.payment_method)}</Badge>
                                        </TableCell>
                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} text-sm text-gray-600`}>{payment.notes || '-'}</TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className={`${isRTL ? 'text-right' : 'text-left'} flex items-center gap-2`}>
                        <FileText className="w-5 h-5 text-purple-600" />
                        {t('bookingsBreakdown')} ({filteredBookings.length})
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('bookingNumber')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('client')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('sale')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('cost')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('profit')}</TableHead>
                                <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('payment')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                <TableRow><TableCell colSpan="6" className="text-center">{t('loading')}</TableCell></TableRow>
                            ) : filteredBookings.length === 0 ? (
                                <TableRow><TableCell colSpan="6" className="text-center text-gray-500">{t('noBookingsInPeriod')}</TableCell></TableRow>
                            ) : (
                                filteredBookings.map(booking => {
                                    const profit = (booking.total_sale_amount || 0) - (booking.total_net_amount || 0);
                                    return (
                                        <TableRow key={booking.id}>
                                            <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-medium`}>
                                                <Link to={createPageUrl(`Bookings?bookingId=${booking.id}`)} className="text-blue-600 hover:underline">
                                                    #{booking.booking_sequence_number || booking.booking_number}
                                                </Link>
                                            </TableCell>
                                            <TableCell className={isRTL ? 'text-right' : 'text-left'}>{booking.client_name}</TableCell>
                                            <TableCell className={isRTL ? 'text-right' : 'text-left'}>฿{booking.total_sale_amount?.toLocaleString() || '0'}</TableCell>
                                            <TableCell className={isRTL ? 'text-right' : 'text-left'}>฿{booking.total_net_amount?.toLocaleString() || '0'}</TableCell>
                                            <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-bold text-purple-700`}>฿{profit.toLocaleString()}</TableCell>
                                            <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                <Badge variant={booking.payment_status === 'paid' ? 'default' : 'outline'}>
                                                    {t(booking.payment_status)}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}