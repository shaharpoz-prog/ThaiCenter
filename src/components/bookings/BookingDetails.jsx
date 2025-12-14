import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Edit, Printer, FileText, User, Mail, Phone, Calendar, Hotel, DollarSign, BarChart2, CreditCard, Users } from "lucide-react";
import { format, isValid, parseISO } from "date-fns";
import { he } from "date-fns/locale";
import { createPageUrl } from '@/utils';
import CreditCardChargeModal from './CreditCardChargeModal';
import { useLanguage } from '../language/LanguageProvider';
import { base44 } from '@/api/base44Client';

const safeFormat = (dateInput, formatStr = 'dd/MM/yyyy', { fallback = 'לא הוגדר' } = {}) => {
  if (!dateInput) return fallback;
  try {
    const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
    if (!isValid(date)) return fallback;
    return format(date, formatStr, { locale: he });
  } catch (error) {
    return fallback;
  }
};

const getStatusStyles = () => ({
    paid: 'bg-green-100 text-green-800',
    partial: 'bg-yellow-100 text-yellow-800',
    pending: 'bg-gray-100 text-gray-800',
    refunded: 'bg-red-100 text-red-800',
    active: 'bg-blue-100 text-blue-800',
    completed: 'bg-purple-100 text-purple-800',
    cancelled: 'bg-red-100 text-red-800',
    modified: 'bg-orange-100 text-orange-800',
    confirmed: 'bg-green-100 text-green-800',
});

export default function BookingDetails({ booking, onBack, onEdit, onPrintVouchers }) {
    const { t, isRTL } = useLanguage();
    const [showChargeModal, setShowChargeModal] = React.useState(false);
    const [totalPaid, setTotalPaid] = React.useState(0);
    const [isLoadingPayments, setIsLoadingPayments] = React.useState(true);
    
    const getStatusLabels = (t) => ({
        paid: t('paid'),
        partial: t('partial'),
        pending: t('pending'),
        refunded: t('refunded'),
        active: t('active'),
        completed: t('completed'),
        cancelled: t('cancelled'),
        modified: t('modified'),
        confirmed: t('confirmed'),
    });

    const statusLabels = getStatusLabels(t);
    const statusStyles = getStatusStyles();

    // טעינת תשלומים בפועל מבסיס הנתונים
    React.useEffect(() => {
        const loadPayments = async () => {
            setIsLoadingPayments(true);
            try {
                const payments = await base44.entities.Payment.filter({ booking_id: booking.id });
                const incomingPayments = payments.filter(p => p.payment_type === 'incoming');
                const total = incomingPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
                setTotalPaid(total);
            } catch (error) {
                console.error("Error loading payments:", error);
                setTotalPaid(0);
            } finally {
                setIsLoadingPayments(false);
            }
        };
        
        if (booking.id) {
            loadPayments();
        }
    }, [booking.id]);

    // חישוב נותר לתשלום
    const amountDue = React.useMemo(() => {
        return (booking.total_sale_amount || 0) - totalPaid;
    }, [booking.total_sale_amount, totalPaid]);

    const handleChargeSuccess = async (transactionData) => {
        alert(`${isRTL ? 'החיוב בוצע בהצלחה! קוד אישור:' : 'Charge successful! Approval code:'} ${transactionData.bank_response.approval_code}`);
        setShowChargeModal(false);
        
        // רענון התשלומים
        try {
            const payments = await base44.entities.Payment.filter({ booking_id: booking.id });
            const incomingPayments = payments.filter(p => p.payment_type === 'incoming');
            const total = incomingPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
            setTotalPaid(total);
        } catch (error) {
            console.error("Error reloading payments:", error);
        }
    };

    return (
        <div className="p-8 bg-gray-50 min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="max-w-6xl mx-auto">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" onClick={onBack} size="icon" className="hover:bg-gray-200">
                            <ArrowRight className="w-5 h-5" />
                        </Button>
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900">{t('bookingDetails')} #{booking.booking_sequence_number || booking.booking_number}</h1>
                            <p className="text-gray-600">{t('for')} {booking.client_name}</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <Button onClick={() => onEdit(booking)} variant="outline">
                            <Edit className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                            {t('editBooking')}
                        </Button>
                        <Button onClick={() => setShowChargeModal(true)} className="bg-green-600 hover:bg-green-700">
                            <CreditCard className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                            {t('chargeCreditCard')}
                        </Button>
                        <Button onClick={() => onPrintVouchers(booking)}>
                            <Printer className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                            {t('printVouchers', {defaultValue: 'הדפס שוברים'})}
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column - Financials & Status */}
                    <div className="lg:col-span-1 space-y-6">
                        <Card className="shadow-lg border-0">
                            <CardHeader><CardTitle className="flex items-center gap-2"><DollarSign /> {t('financialSummary')}</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex justify-between items-baseline p-3 bg-blue-50 rounded-lg">
                                    <span className="font-medium text-blue-800">{t('totalSaleAmount')}:</span>
                                    <span className="font-bold text-xl text-blue-900">฿{booking.total_sale_amount?.toLocaleString() || 0}</span>
                                </div>
                                <div className="flex justify-between items-baseline p-3 bg-yellow-50 rounded-lg">
                                    <span className="font-medium text-yellow-800">{t('totalNetAmount')}:</span>
                                    <span className="font-bold text-xl text-yellow-900">฿{booking.total_net_amount?.toLocaleString() || 0}</span>
                                </div>
                                <div className="flex justify-between items-baseline p-3 bg-green-50 rounded-lg">
                                    <span className="font-medium">{t('profit')}:</span>
                                    <span className="font-bold text-xl text-green-900">฿{booking.profit?.toLocaleString() || 0}</span>
                                </div>
                                <div className="border-t-2 border-gray-200 my-2"></div>
                                <div className="flex justify-between items-baseline p-3 bg-purple-50 rounded-lg">
                                    <span className="font-medium text-purple-800">{isRTL ? 'סה"כ שולם:' : 'Total Paid:'}</span>
                                    <span className="font-bold text-xl text-purple-900">฿{totalPaid.toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between items-baseline p-3 bg-red-50 rounded-lg border-2 border-red-200">
                                    <span className="font-medium text-red-800">{isRTL ? 'נותר לתשלום:' : 'Amount Due:'}</span>
                                    <span className="font-bold text-2xl text-red-900">฿{amountDue.toLocaleString()}</span>
                                </div>
                            </CardContent>
                        </Card>
                        <Card className="shadow-lg border-0">
                            <CardHeader><CardTitle className="flex items-center gap-2"><BarChart2 /> {t('statuses')}</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <span className="font-medium">{t('bookingStatus')}:</span>
                                    <Badge className={`${statusStyles[booking.booking_status]} text-sm px-3 py-1`}>{statusLabels[booking.booking_status] || booking.booking_status}</Badge>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="font-medium">{t('paymentStatus')}:</span>
                                    <Badge className={`${statusStyles[booking.payment_status]} text-sm px-3 py-1`}>{statusLabels[booking.payment_status] || booking.payment_status}</Badge>
                                </div>
                            </CardContent>
                        </Card>
                         <Card className="shadow-lg border-0">
                            <CardHeader><CardTitle className="flex items-center gap-2"><FileText /> {t('notes')}</CardTitle></CardHeader>
                            <CardContent>
                                {booking.internal_notes && <p className="text-gray-700 bg-gray-100 p-3 rounded-md">{booking.internal_notes}</p>}
                                {!booking.internal_notes && <p className="text-gray-500">{t('noNotes')}</p>}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right Column - Booking Details */}
                    <div className="lg:col-span-2 space-y-6">
                        <Card className="shadow-lg border-0">
                            <CardHeader><CardTitle className="flex items-center gap-2"><User /> {t('clientAndTripDetails')}</CardTitle></CardHeader>
                            <CardContent className="grid grid-cols-2 gap-4">
                                <div className="flex items-center gap-3"><Mail className="w-4 h-4 text-gray-500" /><span>{booking.client_email}</span></div>
                                <div className="flex items-center gap-3"><Phone className="w-4 h-4 text-gray-500" /><span>{booking.client_phone || t('notEntered')}</span></div>
                                <div className="flex items-center gap-3 col-span-2"><Calendar className="w-4 h-4 text-gray-500" /><span>{safeFormat(booking.travel_dates?.check_in)} - {safeFormat(booking.travel_dates?.check_out)}</span></div>
                            </CardContent>
                        </Card>

                        <Card className="shadow-lg border-0">
                             <CardHeader><CardTitle className="flex items-center gap-2"><Users /> {t('passengerList', { defaultValue: 'רשימת נוסעים' })}</CardTitle></CardHeader>
                             <CardContent>
                                {booking.participants_list && booking.participants_list.length > 0 ? (
                                    <ul className="space-y-2">
                                        {booking.participants_list.map((p, index) => (
                                            <li key={index} className="flex items-center gap-3 p-2 bg-gray-50 rounded-md">
                                                <User className="w-4 h-4 text-gray-600" />
                                                <span className="font-mono text-sm">{p.title}. {p.full_name}</span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="text-gray-500">{t('noPassengersListed', { defaultValue: 'לא הוזנו נוסעים.'})}</p>
                                )}
                             </CardContent>
                        </Card>

                        <Card className="shadow-lg border-0">
                            <CardHeader><CardTitle className="flex items-center gap-2"><Hotel /> {t('bookedHotels')}</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                {booking.hotels_booked?.map((hotel, index) => (
                                    <div key={index} className="p-4 border rounded-xl bg-gray-50">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <h4 className="font-bold text-lg text-gray-800">{hotel.hotel_name}</h4>
                                                <p className="text-sm text-gray-600">{hotel.nights} {t('nights')}, {hotel.number_of_rooms} {t('rooms')} {t('ofRoomType')} {hotel.room_type}</p>
                                            </div>
                                            <Badge className={`${statusStyles[hotel.status]} text-sm`}>{statusLabels[hotel.status] || hotel.status}</Badge>
                                        </div>
                                        <div className="mt-2 border-t pt-2">
                                            <p className="text-sm"><span className="font-medium">{t('confirmationNumber')}:</span> {hotel.confirmation_number || t('notEnteredYet')}</p>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>

                        {/* Flights */}
                        {booking.flights_booked && booking.flights_booked.length > 0 && (
                            <Card className="shadow-lg border-0">
                                <CardHeader><CardTitle>{t('bookedFlights', {defaultValue: 'טיסות מוזמנות'})}</CardTitle></CardHeader>
                                <CardContent className="space-y-3">
                                    {booking.flights_booked.map((flight, index) => (
                                        <div key={index} className="p-3 border rounded-lg bg-green-50">
                                            <div className="font-bold">{flight.airline} {flight.flight_number}</div>
                                            <div className="text-sm text-gray-600">{flight.route}</div>
                                            <div className="text-sm">{safeFormat(flight.date)} • {flight.departure_time} - {flight.arrival_time}</div>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        )}

                        {/* Attractions */}
                        {booking.attractions_booked && booking.attractions_booked.length > 0 && (
                            <Card className="shadow-lg border-0">
                                <CardHeader><CardTitle>{t('bookedAttractions', {defaultValue: 'אטרקציות מוזמנות'})}</CardTitle></CardHeader>
                                <CardContent className="space-y-3">
                                    {booking.attractions_booked.map((attraction, index) => (
                                        <div key={index} className="p-3 border rounded-lg bg-purple-50">
                                            <div className="font-bold">{attraction.attraction_name}</div>
                                            <div className="text-sm text-gray-600">{safeFormat(attraction.date)}</div>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        )}

                        {/* Transfers */}
                        {booking.transfers_booked && booking.transfers_booked.length > 0 && (
                            <Card className="shadow-lg border-0">
                                <CardHeader><CardTitle>{t('bookedTransfers', {defaultValue: 'הסעות מוזמנות'})}</CardTitle></CardHeader>
                                <CardContent className="space-y-3">
                                    {booking.transfers_booked.map((transfer, index) => (
                                        <div key={index} className="p-3 border rounded-lg bg-orange-50">
                                            <div className="font-bold">{transfer.route}</div>
                                            <div className="text-sm text-gray-600">{transfer.vehicle_type} • {safeFormat(transfer.date)}</div>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
            
            {showChargeModal && (
                <CreditCardChargeModal
                    booking={booking}
                    onClose={() => setShowChargeModal(false)}
                    onSuccess={handleChargeSuccess}
                />
            )}
        </div>
    );
}