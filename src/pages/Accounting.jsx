export const isPublic = false;

import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Calculator, Eye, Search, Plus, Receipt, Printer, Download, Edit, ArrowDownCircle, ArrowUpCircle, Trash2 } from 'lucide-react';
import { format, parseISO, isValid } from 'date-fns';
import { he } from 'date-fns/locale';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import ExchangeRateManager from '../components/accounting/ExchangeRateManager';
import PaymentForm from '../components/accounting/PaymentForm';
import FinancialReports from '../components/accounting/FinancialReports';
import { useLanguage } from '../components/language/LanguageProvider'; // Updated path
import { useAuth } from '../components/auth/AuthProvider';

const safeFormat = (dateInput, formatStr = 'dd/MM/yy') => {
    if (!dateInput) return 'N/A';
    try {
        const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
        return isValid(date) ? format(date, formatStr, { locale: he }) : 'N/A';
    } catch {
        return 'N/A';
    }
};

export default function Accounting() {
    const { t, isRTL } = useLanguage();
    const { user } = useAuth();
    const [bookings, setBookings] = useState([]);
    const [payments, setPayments] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState("bookings");
    const [bookingSearchTerm, setBookingSearchTerm] = useState("");
    const [paymentSearchTerm, setPaymentSearchTerm] = useState("");
    const [showPaymentForm, setShowPaymentForm] = useState(false);
    const [editingPayment, setEditingPayment] = useState(null);

    const isAdmin = user?.role === 'admin';

    useEffect(() => {
        loadData();
    }, []);



    const updateBookingPaymentStatus = async (bookingId) => {
        try {
            const booking = bookings.find(b => b.id === bookingId);
            if (!booking) return;
            
            const allPaymentsForBooking = await base44.entities.Payment.filter({ booking_id: bookingId });
            const totalPaid = allPaymentsForBooking
                .filter(p => p.payment_type === 'incoming')
                .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
            
            let newPaymentStatus = 'pending';
            if (totalPaid >= booking.total_sale_amount) {
                newPaymentStatus = 'paid';
            } else if (totalPaid > 0) {
                newPaymentStatus = 'partial';
            }
            
            await base44.entities.Booking.update(booking.id, { payment_status: newPaymentStatus });
        } catch (error) {
            console.error("Error updating booking payment status:", error);
        }
    };

    const loadData = async () => {
        setIsLoading(true);
        try {
            const allBookings = await base44.entities.Booking.list('-created_date');
            await new Promise(resolve => setTimeout(resolve, 150));
            
            const allPayments = await base44.entities.Payment.list('-created_date');
            
            setBookings(allBookings || []);
            const paymentsWithType = (allPayments || []).map(p => ({
                ...p,
                payment_type: p.payment_type || 'incoming'
            }));
            setPayments(paymentsWithType);
        } catch (error) {
            console.error("Error loading data:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const getNextPaymentNumber = async () => {
        const currentYear = new Date().getFullYear();
        const yearPayments = payments.filter(p => 
            p.payment_number?.startsWith(`REC-${currentYear}`)
        );
        const nextNum = yearPayments.length + 1;
        return `REC-${currentYear}-${String(nextNum).padStart(4, '0')}`;
    };

    const getNextSequenceNumber = async () => {
        const allPayments = await base44.entities.Payment.list();
        const maxSeq = allPayments.reduce((max, p) => {
            const seq = p.payment_sequence_number || 0;
            return seq > max ? seq : max;
        }, 0);
        return maxSeq + 1;
    };

    const logPaymentChange = async (paymentId, paymentNumber, paymentSeqNum, bookingId, bookingNum, bookingSeqNum, changeType, paymentType, oldData, newData) => {
        try {
            const changes = [];
            
            if (changeType === 'created') {
                changes.push({
                    payment_id: paymentId,
                    payment_number: paymentNumber,
                    payment_sequence_number: paymentSeqNum,
                    booking_id: bookingId,
                    booking_number: bookingNum,
                    booking_sequence_number: bookingSeqNum,
                    change_timestamp: new Date().toISOString(),
                    agent_name: user?.full_name || user?.username || 'System',
                    change_type: 'created',
                    payment_type: paymentType,
                    amount: newData.amount || 0,
                    currency: newData.currency || 'THB',
                    description: `תשלום ${paymentType === 'incoming' ? 'נכנס' : 'יוצא'} חדש נוצר`
                });
            } else if (changeType === 'deleted') {
                changes.push({
                    payment_id: paymentId,
                    payment_number: paymentNumber,
                    payment_sequence_number: paymentSeqNum,
                    booking_id: bookingId,
                    booking_number: bookingNum,
                    booking_sequence_number: bookingSeqNum,
                    change_timestamp: new Date().toISOString(),
                    agent_name: user?.full_name || user?.username || 'System',
                    change_type: 'deleted',
                    payment_type: paymentType,
                    amount: oldData.amount || 0,
                    currency: oldData.currency || 'THB',
                    description: `תשלום נמחק`
                });
            } else {
                // Check for amount changes
                if (oldData.amount !== newData.amount) {
                    changes.push({
                        payment_id: paymentId,
                        payment_number: paymentNumber,
                        payment_sequence_number: paymentSeqNum,
                        booking_id: bookingId,
                        booking_number: bookingNum,
                        booking_sequence_number: bookingSeqNum,
                        change_timestamp: new Date().toISOString(),
                        agent_name: user?.full_name || user?.username || 'System',
                        change_type: 'amount_changed',
                        payment_type: paymentType,
                        field_changed: 'amount',
                        old_value: String(oldData.amount || 0),
                        new_value: String(newData.amount || 0),
                        amount: newData.amount || 0,
                        currency: newData.currency || 'THB',
                        description: `שינוי בסכום: ${oldData.amount || 0} → ${newData.amount || 0}`
                    });
                }
            }
            
            // Save all changes
            for (const change of changes) {
                await base44.entities.PaymentChangeLog.create(change);
            }
        } catch (error) {
            console.error("Error logging payment change:", error);
        }
    };

    const handleSavePayment = async (paymentData) => {
        try {
            if (editingPayment && editingPayment.id) {
                await base44.entities.Payment.update(editingPayment.id, paymentData);
                
                const booking = bookings.find(b => b.id === paymentData.booking_id);
                await logPaymentChange(
                    editingPayment.id,
                    paymentData.payment_number || editingPayment.payment_number,
                    paymentData.payment_sequence_number || editingPayment.payment_sequence_number,
                    paymentData.booking_id,
                    booking?.booking_number,
                    booking?.booking_sequence_number,
                    'modified',
                    paymentData.payment_type,
                    editingPayment,
                    paymentData
                );
                
                alert(t('paymentUpdatedSuccessfully'));
            } else {
                const [paymentNumber, sequenceNumber] = await Promise.all([
                    getNextPaymentNumber(),
                    getNextSequenceNumber()
                ]);
                
                // Get booking_sequence_number if booking_id exists
                let bookingSequenceNumber = null;
                let bookingNumber = null;
                if (paymentData.booking_id) {
                    const booking = bookings.find(b => b.id === paymentData.booking_id);
                    if (booking) {
                        bookingSequenceNumber = booking.booking_sequence_number || null;
                        bookingNumber = booking.booking_number || null;
                    }
                }
                
                const newPayment = {
                    ...paymentData,
                    payment_number: paymentNumber,
                    payment_sequence_number: sequenceNumber,
                    booking_sequence_number: bookingSequenceNumber,
                    receipt_sent: false
                };
                
                const createdPayment = await base44.entities.Payment.create(newPayment);
                
                await logPaymentChange(
                    createdPayment.id,
                    paymentNumber,
                    sequenceNumber,
                    paymentData.booking_id,
                    bookingNumber,
                    bookingSequenceNumber,
                    'created',
                    paymentData.payment_type,
                    {},
                    newPayment
                );
                
                // עדכון סטטוס תשלום של ההזמנה מחדש לאחר תשלום חדש
                if (paymentData.booking_id && paymentData.payment_type === 'incoming') {
                    await updateBookingPaymentStatus(paymentData.booking_id);
                }
                alert(t('paymentSavedSuccessfully'));
            }
            
            setShowPaymentForm(false);
            setEditingPayment(null);
            await loadData();
        } catch (error) {
            console.error("Error saving payment:", error);
            alert(t('errorSavingPayment'));
        }
    };

    const handleEditPayment = (payment) => {
        setEditingPayment(payment);
        setShowPaymentForm(true);
    };

    const handleDeletePayment = async (payment) => {
        if (!isAdmin) {
            alert(t('onlyAdminCanDelete'));
            return;
        }
        
        if (window.confirm(t('confirmDeletePayment'))) {
            try {
                const booking = bookings.find(b => b.id === payment.booking_id);
                await logPaymentChange(
                    payment.id,
                    payment.payment_number,
                    payment.payment_sequence_number,
                    payment.booking_id,
                    booking?.booking_number,
                    booking?.booking_sequence_number,
                    'deleted',
                    payment.payment_type,
                    payment,
                    {}
                );
                
                await base44.entities.Payment.delete(payment.id);
                alert(t('paymentDeletedSuccessfully'));
                await loadData();
            } catch (error) {
                console.error("Error deleting payment:", error);
                alert(t('errorDeletingPayment'));
            }
        }
    };

    const handlePrintReceipt = (payment) => {
        const receiptUrl = `${window.location.origin}${createPageUrl('ReceiptPublicView')}?id=${payment.id}&autoPrint=true`;
        window.open(receiptUrl, '_blank');
    };

    const handleDownloadReceipt = (payment) => {
        const receiptUrl = `${window.location.origin}${createPageUrl('ReceiptPublicView')}?id=${payment.id}`;
        window.open(receiptUrl, '_blank');
    };

    const filteredBookingsForTab = bookings.filter(booking => {
        const matchesSearch = booking.client_name?.toLowerCase().includes(bookingSearchTerm.toLowerCase()) ||
                              booking.booking_number?.toLowerCase().includes(bookingSearchTerm.toLowerCase()) ||
                              booking.booking_sequence_number?.toString().includes(bookingSearchTerm.toLowerCase());
        return matchesSearch;
    });

    const filteredPayments = payments.filter(payment => {
        const matchesSearch = payment.client_name?.toLowerCase().includes(paymentSearchTerm.toLowerCase()) ||
                              payment.payment_number?.toLowerCase().includes(paymentSearchTerm.toLowerCase()) ||
                              payment.booking_number?.toLowerCase().includes(paymentSearchTerm.toLowerCase()) ||
                              payment.booking_sequence_number?.toString().includes(paymentSearchTerm.toLowerCase());
        return matchesSearch;
    });

    const paymentStatusColors = {
        paid: "bg-green-100 text-green-800",
        partial: "bg-yellow-100 text-yellow-800", 
        pending: "bg-red-100 text-red-800",
        refunded: "bg-blue-100 text-blue-800"
    };

    const currencySymbols = {
        THB: '฿',
        ILS: '₪',
        USD: '$'
    };

    return (
        <div className="p-8 bg-gray-50 min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="max-w-7xl mx-auto">
                <div className={`flex justify-between items-center mb-6 ${isRTL ? '' : 'flex-row-reverse'}`}>
                    <div className={`flex items-center gap-3 ${isRTL ? '' : 'flex-row-reverse'}`}>
                        <Calculator className="w-8 h-8 text-green-600" />
                        <div className={isRTL ? "text-right" : "text-left"}>
                            <h1 className="text-3xl font-bold text-gray-900">{t('accounting')}</h1>
                            <p className="text-gray-600">{t('accountingSubtitle')}</p>
                        </div>
                    </div>
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full" dir={isRTL ? 'rtl' : 'ltr'}>
                    <TabsList className="grid w-full grid-cols-4 mb-6">
                        <TabsTrigger value="bookings" className={isRTL ? "text-right" : "text-left"}>{t('activeBookings')}</TabsTrigger>
                        <TabsTrigger value="exchange" className={isRTL ? "text-right" : "text-left"}>{t('exchangeRates')}</TabsTrigger>
                        <TabsTrigger value="payments" className={isRTL ? "text-right" : "text-left"}>{t('payments')}</TabsTrigger>
                        <TabsTrigger value="reports" className={isRTL ? "text-right" : "text-left"}>{t('financialReports')}</TabsTrigger>
                    </TabsList>

                    <TabsContent value="bookings" dir={isRTL ? 'rtl' : 'ltr'}>
                        <Card>
                            <CardHeader>
                                <CardTitle className={`${isRTL ? 'text-right' : 'text-left'} flex items-center justify-between`}>
                                    {t('activeBookings')} ({bookings.length} {t('bookings')})
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'}>
                                    <div className="relative">
                                        <Search className={`absolute ${isRTL ? 'right-3' : 'left-3'} top-3 h-4 w-4 text-gray-400`} />
                                        <Input
                                            placeholder={t('searchBooking')}
                                            value={bookingSearchTerm}
                                            onChange={(e) => setBookingSearchTerm(e.target.value)}
                                            className={`${isRTL ? 'pr-10 text-right' : 'pl-10 text-left'}`}
                                            dir={isRTL ? 'rtl' : 'ltr'}
                                        />
                                    </div>
                                    
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('bookingNumber')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('client')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('totalSale')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('paymentStatus')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('actions')}</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {isLoading ? (
                                                <TableRow><TableCell colSpan="5" className="text-center h-24">{t('loading')}</TableCell></TableRow>
                                            ) : filteredBookingsForTab.length === 0 ? (
                                                <TableRow><TableCell colSpan="5" className="text-center h-24 text-gray-500">
                                                    {bookingSearchTerm ? t('noMatchingBookings') : t('noBookings')}
                                                </TableCell></TableRow>
                                            ) : (
                                                filteredBookingsForTab.map((booking) => (
                                                    <TableRow key={booking.id} className="hover:bg-gray-50">
                                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-medium`}>
                                                            #{booking.booking_sequence_number || booking.booking_number}
                                                        </TableCell>
                                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                            {booking.client_name}
                                                        </TableCell>
                                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                            ฿{booking.total_sale_amount?.toLocaleString() || '0'}
                                                        </TableCell>
                                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                            <Badge className={paymentStatusColors[booking.payment_status] || 'bg-gray-100 text-gray-800'}>
                                                                {t(booking.payment_status)}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                            <Link to={createPageUrl(`Bookings?bookingId=${booking.id}`)}>
                                                                <Button variant="outline" size="sm">
                                                                    <Eye className={`w-4 h-4 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                                                                    {t('viewBooking')}
                                                                </Button>
                                                            </Link>
                                                        </TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="exchange" dir={isRTL ? 'rtl' : 'ltr'}>
                        <ExchangeRateManager />
                    </TabsContent>

                    <TabsContent value="payments" dir={isRTL ? 'rtl' : 'ltr'}>
                        <Card>
                            <CardHeader>
                                <div className="flex justify-between items-center">
                                    <CardTitle className={isRTL ? "text-right" : "text-left"}>{t('paymentsManagement')} ({payments.length} {t('payments')})</CardTitle>
                                    <div className="flex gap-2">
                                        <Button 
                                            onClick={() => { setEditingPayment(null); setShowPaymentForm(true); }}
                                            className="bg-green-600 hover:bg-green-700"
                                        >
                                            <ArrowDownCircle className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                                            {t('incomingPayment')}
                                        </Button>
                                        <Button 
                                            onClick={() => { 
                                                setEditingPayment({payment_type: 'outgoing'}); 
                                                setShowPaymentForm(true); 
                                            }}
                                            className="bg-red-600 hover:bg-red-700"
                                        >
                                            <ArrowUpCircle className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                                            {t('outgoingPayment')}
                                        </Button>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-4">
                                    <div className="relative">
                                        <Search className={`absolute ${isRTL ? 'right-3' : 'left-3'} top-3 h-4 w-4 text-gray-400`} />
                                        <Input
                                            placeholder={t('searchPayment')}
                                            value={paymentSearchTerm}
                                            onChange={(e) => setPaymentSearchTerm(e.target.value)}
                                            className={`${isRTL ? 'pr-10 text-right' : 'pl-10 text-left'}`}
                                            dir={isRTL ? 'rtl' : 'ltr'}
                                        />
                                    </div>

                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('paymentNumber')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('type')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('bookingNumber')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('receiptNumber')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('date')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('clientSupplier')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('amount')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('paymentMethod')}</TableHead>
                                                <TableHead className={isRTL ? "text-right" : "text-left"}>{t('actions')}</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {isLoading ? (
                                                <TableRow><TableCell colSpan="9" className="text-center h-24">{t('loading')}</TableCell></TableRow>
                                            ) : filteredPayments.length === 0 ? (
                                                <TableRow><TableCell colSpan="9" className="text-center h-24 text-gray-500">
                                                    {paymentSearchTerm ? t('noMatchingPayments') : t('noPayments')}
                                                </TableCell></TableRow>
                                            ) : (
                                                filteredPayments.map((payment) => (
                                                    <TableRow key={payment.id} className="hover:bg-gray-50">
                                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-bold text-lg`}>
                                                            #{payment.payment_sequence_number || '-'}
                                                        </TableCell>
                                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                            {payment.payment_type === 'incoming' ? 
                                                                <Badge className="bg-green-100 text-green-800 flex items-center gap-1 w-fit">
                                                                    <ArrowDownCircle className="w-3 h-3" />
                                                                    {t('incoming')}
                                                                </Badge> :
                                                                <Badge className="bg-red-100 text-red-800 flex items-center gap-1 w-fit">
                                                                    <ArrowUpCircle className="w-3 h-3" />
                                                                    {t('outgoing')}
                                                                </Badge>
                                                            }
                                                        </TableCell>
                                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-medium`}>
                                                           {payment.booking_id ? (
                                                               <Link to={createPageUrl(`Bookings?bookingId=${payment.booking_id}`)} className="text-blue-600 hover:underline font-bold">
                                                                   #{payment.booking_sequence_number || bookings.find(b => b.id === payment.booking_id)?.booking_sequence_number || payment.booking_number}
                                                               </Link>
                                                           ) : (
                                                               <span className="text-gray-400">-</span>
                                                           )}
                                                        </TableCell>
                                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-medium`}>
                                                           <div className="flex items-center gap-2">
                                                               <Receipt className="w-4 h-4 text-green-600" />
                                                               {payment.payment_sequence_number ? `#${payment.payment_sequence_number}` : payment.payment_number}
                                                           </div>
                                                        </TableCell>
                                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                            {safeFormat(payment.payment_date, 'dd/MM/yyyy')}
                                                        </TableCell>
                                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                            {payment.client_name}
                                                        </TableCell>
                                                        <TableCell className={`${isRTL ? 'text-right' : 'text-left'} font-bold ${payment.payment_type === 'incoming' ? 'text-green-700' : 'text-red-700'}`}>
                                                            {currencySymbols[payment.currency]}{payment.amount?.toLocaleString()}
                                                        </TableCell>
                                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                            <Badge variant="outline">
                                                                {t(payment.payment_method)}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                            <div className="flex gap-1">
                                                                <Button 
                                                                    variant="ghost" 
                                                                    size="icon"
                                                                    onClick={() => handleEditPayment(payment)}
                                                                    title={t('editPayment')}
                                                                >
                                                                    <Edit className="w-4 h-4" />
                                                                </Button>
                                                                {payment.payment_type === 'incoming' && (
                                                                    <>
                                                                        <Button 
                                                                            variant="ghost" 
                                                                            size="icon"
                                                                            onClick={() => handlePrintReceipt(payment)}
                                                                            title={t('printReceipt')}
                                                                        >
                                                                            <Printer className="w-4 h-4" />
                                                                        </Button>
                                                                        <Button 
                                                                            variant="ghost" 
                                                                            size="icon"
                                                                            onClick={() => handleDownloadReceipt(payment)}
                                                                            title={t('downloadReceipt')}
                                                                        >
                                                                            <Download className="w-4 h-4" />
                                                                        </Button>
                                                                    </>
                                                                )}
                                                                {isAdmin && (
                                                                    <Button 
                                                                        variant="ghost" 
                                                                        size="icon"
                                                                        onClick={() => handleDeletePayment(payment)}
                                                                        title={t('deletePayment')}
                                                                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                                                    >
                                                                        <Trash2 className="w-4 h-4" />
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="reports" dir={isRTL ? 'rtl' : 'ltr'}>
                        <FinancialReports />
                    </TabsContent>
                </Tabs>

                {showPaymentForm && (
                    <PaymentForm 
                        payment={editingPayment}
                        onSave={handleSavePayment}
                        onCancel={() => {
                            setShowPaymentForm(false);
                            setEditingPayment(null);
                        }}
                    />
                )}
            </div>
        </div>
    );
}