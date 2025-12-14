import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { base44 } from '@/api/base44Client';
import { X, Save, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { useLanguage } from '../language/LanguageProvider';

export default function PaymentForm({ payment, onSave, onCancel }) {
    const { user } = useAuth();
    const { t, isRTL } = useLanguage();
    const [bookings, setBookings] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [selectedBooking, setSelectedBooking] = useState(null);
    const [formData, setFormData] = useState({
        payment_type: payment?.payment_type || 'incoming',
        booking_id: payment?.booking_id || '',
        booking_number: payment?.booking_number || '',
        voucher_number: payment?.voucher_number || '',
        supplier_id: payment?.supplier_id || '',
        client_name: payment?.client_name || '',
        amount: payment?.amount || '',
        currency: payment?.currency || 'THB',
        payment_method: payment?.payment_method || 'bank_transfer',
        payment_date: payment?.payment_date || new Date().toISOString().split('T')[0],
        reference_number: payment?.reference_number || '',
        notes: payment?.notes || '',
        received_by: payment?.received_by || user?.full_name || user?.username || user?.email || ''
    });

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [allBookings, allSuppliers] = await Promise.all([
                base44.entities.Booking.list('-created_date'),
                base44.entities.Supplier.list()
            ]);
            const activeBookings = allBookings.filter(b => 
                b.booking_status === 'active' && 
                b.payment_status !== 'paid'
            );
            setBookings(activeBookings);
            setSuppliers(allSuppliers || []);
        } catch (error) {
            console.error("Error loading data:", error);
        }
    };

    const handleBookingSelect = (bookingId) => {
        const booking = bookings.find(b => b.id === bookingId);
        if (booking) {
            setSelectedBooking(booking);
            setFormData(prev => ({
                ...prev,
                booking_id: booking.id,
                booking_number: booking.booking_number,
                client_name: booking.client_name,
                amount: booking.total_sale_amount || ''
            }));
        } else {
            setSelectedBooking(null);
            setFormData(prev => ({
                ...prev,
                booking_id: '',
                booking_number: '',
                voucher_number: ''
            }));
        }
    };

    const handleSupplierSelect = (supplierId) => {
        const supplier = suppliers.find(s => s.id === supplierId);
        if (supplier) {
            setFormData(prev => ({
                ...prev,
                supplier_id: supplier.id,
                client_name: supplier.name
            }));
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const dataToSave = {
            ...formData,
            received_by: formData.received_by || user?.full_name || user?.username || user?.email || 'System'
        };
        onSave(dataToSave);
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" dir={isRTL ? 'rtl' : 'ltr'}>
            <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white shadow-2xl">
                <CardHeader className="bg-gradient-to-r from-[var(--primary)] to-teal-700 text-white">
                    <div className="flex justify-between items-center">
                        <CardTitle className={`${isRTL ? 'text-right' : 'text-left'} text-white`}>
                            {payment ? t('editPayment') : t('newPaymentRecord')}
                        </CardTitle>
                        <Button variant="ghost" size="icon" onClick={onCancel} className="text-white hover:bg-white/20">
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="p-6 bg-white">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('paymentType')} *</Label>
                            <div className="grid grid-cols-2 gap-4">
                                <Button
                                    type="button"
                                    variant={formData.payment_type === 'incoming' ? 'default' : 'outline'}
                                    className={`w-full ${formData.payment_type === 'incoming' ? 'bg-green-600 hover:bg-green-700' : ''}`}
                                    onClick={() => setFormData({...formData, payment_type: 'incoming'})}
                                >
                                    <ArrowDownCircle className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                                    {t('incomingPayment')}
                                </Button>
                                <Button
                                    type="button"
                                    variant={formData.payment_type === 'outgoing' ? 'default' : 'outline'}
                                    className={`w-full ${formData.payment_type === 'outgoing' ? 'bg-red-600 hover:bg-red-700' : ''}`}
                                    onClick={() => setFormData({...formData, payment_type: 'outgoing'})}
                                >
                                    <ArrowUpCircle className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                                    {t('outgoingPayment')}
                                </Button>
                            </div>
                        </div>

                        {formData.payment_type === 'incoming' ? (
                            <div>
                                <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('selectBookingOptional')}</Label>
                                <Select value={formData.booking_id} onValueChange={handleBookingSelect}>
                                    <SelectTrigger className={isRTL ? 'text-right' : 'text-left'}>
                                        <SelectValue placeholder={t('selectBookingOrLeaveEmpty')} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={null}>{t('noLinkedBooking')}</SelectItem>
                                        {bookings.map(booking => (
                                            <SelectItem key={booking.id} value={booking.id}>
                                                #{booking.booking_sequence_number || booking.booking_number} - {booking.client_name} (฿{booking.total_sale_amount?.toLocaleString()})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        ) : (
                            <>
                                <div>
                                    <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('selectBookingOptional')}</Label>
                                    <Select value={formData.booking_id} onValueChange={handleBookingSelect}>
                                        <SelectTrigger className={isRTL ? 'text-right' : 'text-left'}>
                                            <SelectValue placeholder={t('selectBookingForVouchers')} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={null}>{t('noLinkedBooking')}</SelectItem>
                                            {bookings.map(booking => (
                                                <SelectItem key={booking.id} value={booking.id}>
                                                    #{booking.booking_sequence_number || booking.booking_number} - {booking.client_name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                
                                {selectedBooking?.vouchers && selectedBooking.vouchers.length > 0 && (
                                    <div>
                                        <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('selectVoucher')}</Label>
                                        <Select value={formData.voucher_number} onValueChange={(value) => setFormData({...formData, voucher_number: value})}>
                                            <SelectTrigger className={isRTL ? 'text-right' : 'text-left'}>
                                                <SelectValue placeholder={t('selectVoucherOptional')} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value={null}>{t('noVoucherSelected')}</SelectItem>
                                                {selectedBooking.vouchers.map((voucher, idx) => (
                                                    <SelectItem key={idx} value={voucher.voucher_number}>
                                                        {voucher.voucher_number} - {voucher.service_name} (฿{voucher.net_price?.toLocaleString()})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}

                                <div>
                                    <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('selectSupplier')}</Label>
                                    <Select value={formData.supplier_id} onValueChange={handleSupplierSelect}>
                                        <SelectTrigger className={isRTL ? 'text-right' : 'text-left'}>
                                            <SelectValue placeholder={t('selectSupplierOrEnterManually')} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={null}>{t('noSupplierSelected')}</SelectItem>
                                            {suppliers.map(supplier => (
                                                <SelectItem key={supplier.id} value={supplier.id}>
                                                    {supplier.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </>
                        )}

                        <div>
                            <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>
                                {formData.payment_type === 'incoming' ? t('clientNameRequired') : t('supplierNameRequired')}
                            </Label>
                            <Input
                                value={formData.client_name}
                                onChange={(e) => setFormData({...formData, client_name: e.target.value})}
                                className={isRTL ? 'text-right' : 'text-left'}
                                required
                                placeholder={formData.payment_type === 'incoming' ? t('clientFullName') : t('supplierOrHotelName')}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('amount')} *</Label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    value={formData.amount}
                                    onChange={(e) => setFormData({...formData, amount: e.target.value})}
                                    className={isRTL ? 'text-right' : 'text-left'}
                                    required
                                    placeholder="0.00"
                                />
                            </div>
                            <div>
                                <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('currency')} *</Label>
                                <Select value={formData.currency} onValueChange={(value) => setFormData({...formData, currency: value})}>
                                    <SelectTrigger className={isRTL ? 'text-right' : 'text-left'}>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="THB">{t('thaiBaht')}</SelectItem>
                                        <SelectItem value="ILS">{t('shekel')}</SelectItem>
                                        <SelectItem value="USD">{t('usDollar')}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div>
                            <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('paymentMethod')} *</Label>
                            <Select value={formData.payment_method} onValueChange={(value) => setFormData({...formData, payment_method: value})}>
                                <SelectTrigger className={isRTL ? 'text-right' : 'text-left'}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="bank_transfer">{t('bank_transfer')}</SelectItem>
                                    <SelectItem value="credit_card">{t('credit_card')}</SelectItem>
                                    <SelectItem value="cash">{t('cash')}</SelectItem>
                                    <SelectItem value="check">{t('check')}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div>
                            <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('paymentDate')} *</Label>
                            <Input
                                type="date"
                                value={formData.payment_date}
                                onChange={(e) => setFormData({...formData, payment_date: e.target.value})}
                                className={isRTL ? 'text-right' : 'text-left'}
                                required
                            />
                        </div>

                        <div>
                            <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('referenceNumber')}</Label>
                            <Input
                                value={formData.reference_number}
                                onChange={(e) => setFormData({...formData, reference_number: e.target.value})}
                                className={isRTL ? 'text-right' : 'text-left'}
                                placeholder={t('transferOrReferenceNumber')}
                            />
                        </div>

                        <div>
                            <Label className={`${isRTL ? 'text-right' : 'text-left'} block mb-2`}>{t('notes')}</Label>
                            <Textarea
                                value={formData.notes}
                                onChange={(e) => setFormData({...formData, notes: e.target.value})}
                                className={isRTL ? 'text-right' : 'text-left'}
                                placeholder={t('additionalNotesAboutPayment')}
                                rows={3}
                            />
                        </div>

                        {selectedBooking && (
                            <div className="p-4 bg-blue-50 rounded-lg">
                                <p className="text-sm font-semibold mb-2">{t('bookingDetails')}:</p>
                                <div className="text-sm space-y-1">
                                    <p>{t('bookingNumber')}: #{selectedBooking.booking_sequence_number || selectedBooking.booking_number}</p>
                                    <p>{t('totalForBooking')}: ฿{selectedBooking.total_sale_amount?.toLocaleString()}</p>
                                    <p>{t('currentPaymentStatus')}: {t(selectedBooking.payment_status)}</p>
                                </div>
                            </div>
                        )}

                        <div className="flex gap-3 pt-4">
                            <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                                <Save className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                                {payment ? t('updatePayment') : t('savePayment')}
                            </Button>
                            <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
                                {t('cancel')}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}