export const isPublic = false;

import React, { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, ArrowRight, FileText, Printer, Plus, Edit, Save, X, Calendar, MapPin, Users, Bed, Send, Download } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { format, parseISO, isValid } from 'date-fns';
import { he, enUS } from 'date-fns/locale';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { useLanguage } from '../components/language/LanguageProvider';
import { useAuth } from '../components/auth/AuthProvider';

const safeFormat = (date, formatStr = 'dd/MM/yyyy', locale) => {
  if (!date) return 'N/A';
  try {
    const parsedDate = typeof date === 'string' ? parseISO(date) : new Date(date);
    return isValid(parsedDate) ? format(parsedDate, formatStr, { locale }) : 'Invalid Date';
  } catch {
    return 'N/A';
  }
};

const getServiceIcon = (type) => {
  switch (type) {
    case 'hotel': return <Bed className="w-5 h-5" />;
    case 'flight': return <div className="w-5 h-5 text-center">✈️</div>;
    case 'attraction': return <MapPin className="w-5 h-5" />;
    case 'transfer': return <div className="w-5 h-5 text-center">🚗</div>;
    default: return <FileText className="w-5 h-5" />;
  }
};

const getServiceColor = (type) => {
  switch (type) {
    case 'hotel': return 'from-blue-600 to-blue-800';
    case 'flight': return 'from-green-600 to-green-800';
    case 'attraction': return 'from-purple-600 to-purple-800';
    case 'transfer': return 'from-orange-600 to-orange-800';
    default: return 'from-gray-600 to-gray-800';
  }
};

const statusColors = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  confirmed: 'bg-green-100 text-green-800 border-green-300',
  cancelled: 'bg-red-100 text-red-800 border-red-300'
};

function VoucherEditModal({ voucher, onSave, onCancel, roomTypes, t, participants }) {
  const { isRTL } = useLanguage();
  
  // Initialize with deep copy of voucher data
  const [editedVoucher, setEditedVoucher] = useState(() => {
    const initialVoucher = JSON.parse(JSON.stringify(voucher));
    // Ensure extras structure exists
    if (!initialVoucher.service_details) {
      initialVoucher.service_details = {};
    }
    if (!initialVoucher.service_details.extras) {
      initialVoucher.service_details.extras = {
        extra_bed_adult: { quantity: 0, price: 0 },
        extra_bed_child: { quantity: 0, price: 0 },
        child_sharing_bed: { quantity: 0, price: 0 },
        baby_crib: { enabled: false, price: 0 },
        late_checkout: { enabled: false, price: 0 }
      };
    }
    if (!initialVoucher.service_details.room_assignments) {
      initialVoucher.service_details.room_assignments = [];
    }
    return initialVoucher;
  });

  const handleChange = (field, value) => {
    if (field.startsWith('details.')) {
      const detailField = field.replace('details.', '');
      setEditedVoucher((prev) => ({
        ...prev,
        service_details: {
          ...prev.service_details,
          [detailField]: value
        }
      }));
    } else if (field.startsWith('extras.')) {
      const extrasPath = field.replace('extras.', '').split('.');
      setEditedVoucher((prev) => {
        const newExtras = JSON.parse(JSON.stringify(prev.service_details?.extras || {}));
        if (extrasPath.length === 2) {
          if (!newExtras[extrasPath[0]]) {
            newExtras[extrasPath[0]] = {};
          }
          newExtras[extrasPath[0]][extrasPath[1]] = value;
        }
        return {
          ...prev,
          service_details: {
            ...prev.service_details,
            extras: newExtras
          }
        };
      });
    } else {
      setEditedVoucher((prev) => ({ ...prev, [field]: value }));
    }
  };

  const handleRoomAssignment = (roomNumber, participant, isAssigned) => {
    setEditedVoucher((prev) => {
      const newRoomAssignments = JSON.parse(JSON.stringify(prev.service_details?.room_assignments || []));
      
      let roomEntryIndex = newRoomAssignments.findIndex(r => r.room_number === roomNumber);
      if (roomEntryIndex === -1) {
        newRoomAssignments.push({ room_number: roomNumber, guests: [] });
        roomEntryIndex = newRoomAssignments.length - 1;
      }
      
      const roomEntry = newRoomAssignments[roomEntryIndex];
      if (!roomEntry.guests) roomEntry.guests = [];
      
      if (isAssigned) {
        const alreadyExists = roomEntry.guests.some(g => g.full_name === participant.full_name);
        if (!alreadyExists) {
          roomEntry.guests.push({ title: participant.title, full_name: participant.full_name });
        }
      } else {
        roomEntry.guests = roomEntry.guests.filter(g => g.full_name !== participant.full_name);
      }
      
      return {
        ...prev,
        service_details: {
          ...prev.service_details,
          room_assignments: newRoomAssignments
        }
      };
    });
  };

  const isGuestInRoom = (roomNumber, participantFullName) => {
    const room = editedVoucher.service_details?.room_assignments?.find(r => r.room_number === roomNumber);
    return room?.guests?.some(g => g.full_name === participantFullName) || false;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(editedVoucher);
  };

  const extras = editedVoucher.service_details?.extras || {};
  const numberOfRooms = editedVoucher.service_details?.rooms || 1;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" dir={isRTL ? 'rtl' : 'ltr'}>
      <Card className="w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="bg-slate-50 p-6 flex flex-col space-y-1.5">
          <div className="flex justify-between items-center">
            <CardTitle>{t('editVoucherTitle')} {editedVoucher.voucher_number}</CardTitle>
            <Button variant="ghost" size="icon" onClick={onCancel}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="bg-slate-50 pt-0 p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="service_name">{t('serviceName')}</Label>
                <Input
                  id="service_name"
                  value={editedVoucher.service_name}
                  onChange={(e) => handleChange('service_name', e.target.value)} />
              </div>
              <div>
                <Label htmlFor="status">{t('status')}</Label>
                <Select value={editedVoucher.status} onValueChange={(value) => handleChange('status', value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">{t('pending')}</SelectItem>
                    <SelectItem value="confirmed">{t('confirmed')}</SelectItem>
                    <SelectItem value="cancelled">{t('cancelled')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {editedVoucher.type === 'hotel' && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="check_in">{t('checkInDate')}</Label>
                    <Input
                      id="check_in"
                      type="date"
                      value={editedVoucher.service_details.check_in || ''}
                      onChange={(e) => handleChange('details.check_in', e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="check_out">{t('checkOutDate')}</Label>
                    <Input
                      id="check_out"
                      type="date"
                      value={editedVoucher.service_details.check_out || ''}
                      onChange={(e) => handleChange('details.check_out', e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="room_type">{t('roomType')}</Label>
                    <Select value={editedVoucher.service_details.room_type || ''} onValueChange={(value) => handleChange('details.room_type', value)}>
                      <SelectTrigger>
                        <SelectValue placeholder={t('selectRoomType')} />
                      </SelectTrigger>
                      <SelectContent>
                        {roomTypes.length > 0 ? roomTypes.map((room, index) => (
                          <SelectItem key={index} value={room}>{room}</SelectItem>
                        )) : (
                          <SelectItem value="N/A" disabled>{t('noRoomTypes')}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="rooms">{t('numberOfRooms')}</Label>
                    <Input
                      id="rooms"
                      type="number"
                      value={editedVoucher.service_details.rooms || ''}
                      onChange={(e) => handleChange('details.rooms', parseInt(e.target.value) || 0)} />
                  </div>
                  <div>
                    <Label htmlFor="nights">{t('numberOfNights')}</Label>
                    <Input
                      id="nights"
                      type="number"
                      value={editedVoucher.service_details.nights || ''}
                      onChange={(e) => handleChange('details.nights', parseInt(e.target.value) || 0)} />
                  </div>
                  <div>
                    <Label htmlFor="confirmation_number">{t('confirmationNumber')}</Label>
                    <Input
                      id="confirmation_number"
                      value={editedVoucher.service_details.confirmation_number || ''}
                      onChange={(e) => handleChange('details.confirmation_number', e.target.value)} />
                  </div>
                </div>

                {/* Extras Section */}
                <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
                  <Label className="text-amber-800 font-semibold mb-3 block">תוספות לחדר (Extras)</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="bg-white p-3 rounded border">
                      <Label className="text-sm">מיטה נוספת מבוגר</Label>
                      <div className="flex gap-2 mt-1">
                        <Input
                          type="number"
                          placeholder="כמות"
                          className="w-20"
                          value={extras.extra_bed_adult?.quantity || 0}
                          onChange={(e) => handleChange('extras.extra_bed_adult.quantity', parseInt(e.target.value) || 0)}
                        />
                        <Input
                          type="number"
                          placeholder="מחיר"
                          value={extras.extra_bed_adult?.price || 0}
                          onChange={(e) => handleChange('extras.extra_bed_adult.price', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded border">
                      <Label className="text-sm">מיטה נוספת ילד</Label>
                      <div className="flex gap-2 mt-1">
                        <Input
                          type="number"
                          placeholder="כמות"
                          className="w-20"
                          value={extras.extra_bed_child?.quantity || 0}
                          onChange={(e) => handleChange('extras.extra_bed_child.quantity', parseInt(e.target.value) || 0)}
                        />
                        <Input
                          type="number"
                          placeholder="מחיר"
                          value={extras.extra_bed_child?.price || 0}
                          onChange={(e) => handleChange('extras.extra_bed_child.price', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded border">
                      <Label className="text-sm">ילד חולק מיטה</Label>
                      <div className="flex gap-2 mt-1">
                        <Input
                          type="number"
                          placeholder="כמות"
                          className="w-20"
                          value={extras.child_sharing_bed?.quantity || 0}
                          onChange={(e) => handleChange('extras.child_sharing_bed.quantity', parseInt(e.target.value) || 0)}
                        />
                        <Input
                          type="number"
                          placeholder="מחיר"
                          value={extras.child_sharing_bed?.price || 0}
                          onChange={(e) => handleChange('extras.child_sharing_bed.price', parseFloat(e.target.value) || 0)}
                        />
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded border">
                      <Label className="text-sm">עריסה לתינוק</Label>
                      <div className="flex items-center gap-2 mt-1">
                        <input
                          type="checkbox"
                          checked={extras.baby_crib?.enabled || false}
                          onChange={(e) => handleChange('extras.baby_crib.enabled', e.target.checked)}
                          className="w-4 h-4"
                        />
                        <Input
                          type="number"
                          placeholder="מחיר"
                          value={extras.baby_crib?.price || 0}
                          onChange={(e) => handleChange('extras.baby_crib.price', parseFloat(e.target.value) || 0)}
                          disabled={!extras.baby_crib?.enabled}
                        />
                      </div>
                    </div>
                    <div className="bg-white p-3 rounded border">
                      <Label className="text-sm">צ'ק אאוט מאוחר</Label>
                      <div className="flex items-center gap-2 mt-1">
                        <input
                          type="checkbox"
                          checked={extras.late_checkout?.enabled || false}
                          onChange={(e) => handleChange('extras.late_checkout.enabled', e.target.checked)}
                          className="w-4 h-4"
                        />
                        <Input
                          type="number"
                          placeholder="מחיר"
                          value={extras.late_checkout?.price || 0}
                          onChange={(e) => handleChange('extras.late_checkout.price', parseFloat(e.target.value) || 0)}
                          disabled={!extras.late_checkout?.enabled}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Room Assignments Section */}
                {participants && participants.length > 0 && numberOfRooms > 0 && (
                  <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                    <div className="flex items-center gap-2 mb-3">
                      <Users className="w-4 h-4 text-blue-600" />
                      <Label className="text-blue-800 font-semibold">חלוקה לחדרים</Label>
                    </div>
                    <div className="space-y-3">
                      {Array.from({ length: numberOfRooms }).map((_, roomIdx) => {
                        const roomNumber = roomIdx + 1;
                        const roomGuests = editedVoucher.service_details?.room_assignments?.find(r => r.room_number === roomNumber)?.guests || [];
                        
                        return (
                          <div key={roomNumber} className="bg-white p-3 rounded border">
                            <div className="flex items-center gap-2 mb-2">
                              <Bed className="w-4 h-4 text-gray-500" />
                              <span className="font-medium text-sm">חדר {roomNumber}</span>
                              {roomGuests.length > 0 && (
                                <span className="text-xs text-blue-600">({roomGuests.length} אורחים)</span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {participants.map((participant, pIdx) => {
                                const isAssigned = isGuestInRoom(roomNumber, participant.full_name);
                                return (
                                  <label
                                    key={`room-${roomNumber}-p-${pIdx}`}
                                    className={`flex items-center gap-1.5 px-2 py-1 rounded cursor-pointer text-xs border transition-colors ${
                                      isAssigned ? 'bg-blue-100 border-blue-400' : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isAssigned}
                                      onChange={(e) => handleRoomAssignment(roomNumber, participant, e.target.checked)}
                                      className="w-3 h-3"
                                    />
                                    <span>{participant.title} {participant.full_name}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="sale_price">{t('salePrice')} (฿)</Label>
                <Input
                  id="sale_price"
                  type="number"
                  value={editedVoucher.sale_price || ''}
                  onChange={(e) => handleChange('sale_price', parseFloat(e.target.value) || 0)} />
              </div>
              <div>
                <Label htmlFor="net_price">{t('netPrice')} (฿)</Label>
                <Input
                  id="net_price"
                  type="number"
                  value={editedVoucher.net_price || ''}
                  onChange={(e) => handleChange('net_price', parseFloat(e.target.value) || 0)} />
              </div>
            </div>

            <div>
              <Label htmlFor="payment_due_date">{t('paymentDueDate')}</Label>
              <Input
                id="payment_due_date"
                type="date"
                value={editedVoucher.payment_due_date || ''}
                onChange={(e) => handleChange('payment_due_date', e.target.value)} />
            </div>

            <div>
              <Label htmlFor="special_requests">{t('specialRequestsNotes')}</Label>
              <Textarea
                id="special_requests"
                value={editedVoucher.special_requests || ''}
                onChange={(e) => handleChange('special_requests', e.target.value)}
                rows={3} />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={onCancel}>
                {t('cancel')}
              </Button>
              <Button type="submit">
                <Save className="w-4 h-4 ml-2" />
                {t('saveChanges')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function SendEmailModal({ booking, voucher, index, onClose, hotelEmail, t }) {
  const { isRTL } = useLanguage();
  const [email, setEmail] = useState(hotelEmail || '');
  const [error, setError] = useState('');

  const handlePrepareEmail = () => {
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');

    const voucherUrl = `${window.location.origin}${createPageUrl('VoucherPublicView')}?id=${booking.id}&voucherIndex=${index}`;
    const subject = `Booking Confirmation Request for ${booking.client_name} - Thai Center`;

    const body = `Dear ${voucher.service_name} Reservations Team,

Kindly request your confirmation for the following booking made by Thai Center:

Guest Name: ${booking.client_name}
Check-in: ${voucher.service_details?.check_in || 'N/A'}
Check-out: ${voucher.service_details?.check_out || 'N/A'}
Room Type: ${voucher.service_details?.room_type || 'N/A'}

Please find the official voucher with all details by clicking the link below:
${voucherUrl}

We kindly ask you to review the details and send us your confirmation at your earliest convenience.

Kindly send original tax receipt to us at the following address under these details:

TCIL CO., LTD.
TaxID: 0105568210658
unit number 87/138 Modern Town, 18th floor, Sukhumvit 63
(Ekkamai 3), Khlong Tan Nuea, Watthana, Krung Thep Maha Nakhon 10110

Thank you for your cooperation.

Best Regards,
The Thai Center Team`;

    const mailtoLink = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoLink;
    onClose();
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="bg-gray-50 p-6" dir={isRTL ? 'rtl' : 'ltr'}>
        <DialogHeader>
          <DialogTitle>{t('prepareEmailTitle')}</DialogTitle>
          <DialogDescription>
            {hotelEmail ? t('prepareEmailDescDetected') : t('prepareEmailDescManual')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="hotel-email">{t('reservationsEmailLabel')}</Label>
            <Input
              id="hotel-email"
              type="email"
              placeholder="reservations@hotel.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={!!hotelEmail}
              />

          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t('cancel')}</Button>
          <Button onClick={handlePrepareEmail}>
            <Send className="mr-2 h-4 w-4" />
            {t('prepareAndOpenEmail')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>);

}

export default function Vouchers() {
  const { t, isRTL, language } = useLanguage();
  const { user } = useAuth();
  const dateLocale = language === 'he' ? he : enUS;

  const [booking, setBooking] = useState(null);
  const [hotels, setHotels] = useState([]);
  const [roomTypesForVoucher, setRoomTypesForVoucher] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editingVoucher, setEditingVoucher] = useState(null);
  const [sendingVoucherInfo, setSendingVoucherInfo] = useState(null);
  const [selectedVouchers, setSelectedVouchers] = useState([]);

  const statusLabels = {
    pending: t('pending'),
    confirmed: t('confirmed'),
    cancelled: t('cancelled')
  };

  const loadBooking = useCallback(async (bookingId) => {
    setIsLoading(true);
    setError(null);
    try {
      const [bookingData, hotelsData] = await Promise.all([
          base44.entities.Booking.get(bookingId).catch(async () => {
              const allBookings = await base44.entities.Booking.list();
              return allBookings.find((b) => b.id === bookingId);
          }),
          base44.entities.Hotel.list()
      ]);
      
      if (!bookingData) {
        throw new Error(t('bookingNotFound'));
      }

      setBooking(bookingData);
      setHotels(hotelsData);
    } catch (err) {
      console.error("Error loading booking:", err);
      setError(`${t('errorLoadingBooking')}: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const bookingId = urlParams.get('bookingId');

    if (!bookingId) {
      setError(t('bookingIdNotProvided'));
      setIsLoading(false);
      return;
    }

    loadBooking(bookingId);
  }, [loadBooking, t]);

  const getNextVoucherNumber = async () => {
    try {
        let voucherNumberRecord = await base44.entities.BookingNumber.filter({ type: 'voucher' });
        
        if (voucherNumberRecord.length === 0) {
            const newRecord = await base44.entities.BookingNumber.create({ type: 'voucher', last_number: 99 });
            voucherNumberRecord = [newRecord];
        }

        const nextNumber = voucherNumberRecord[0].last_number + 1;
        await base44.entities.BookingNumber.update(voucherNumberRecord[0].id, { last_number: nextNumber });
        
        return `VN${nextNumber}`;
    } catch (error) {
        console.error('Error getting next voucher number:', error);
        return `VN${Date.now()}`;
    }
  };

  const getNextPaymentNumber = async () => {
    try {
        let paymentNumberRecord = await base44.entities.BookingNumber.filter({ type: 'payment' });
        
        if (paymentNumberRecord.length === 0) {
            const newRecord = await base44.entities.BookingNumber.create({ type: 'payment', last_number: 99 });
            paymentNumberRecord = [newRecord];
        }

        const nextNumber = paymentNumberRecord[0].last_number + 1;
        await base44.entities.BookingNumber.update(paymentNumberRecord[0].id, { last_number: nextNumber });
        
        return nextNumber;
    } catch (error) {
        console.error('Error getting next payment number:', error);
        return Date.now();
    }
  };

  const generateVouchersFromBooking = async (bookingData, existingVouchers = []) => {
    const vouchers = [];
    
    console.log('=== GENERATING VOUCHERS ===');
    
    // Generate Hotel Vouchers
    if (bookingData.hotels_booked?.length > 0) {
      for (const hotel of bookingData.hotels_booked) {
        // Check if hotel has multiple different room types via group_allocations
        if (hotel.group_allocations && hotel.group_allocations.length > 0) {
          // Group allocations by room_type
          const roomTypeGroups = {};
          hotel.group_allocations.forEach(allocation => {
            const rt = allocation.room_type || t('standardRoom');
            if (!roomTypeGroups[rt]) {
              roomTypeGroups[rt] = [];
            }
            roomTypeGroups[rt].push(allocation);
          });
          
          // Create a separate voucher for each room type
          for (const [roomType, allocations] of Object.entries(roomTypeGroups)) {
            const voucherKey = `${hotel.hotel_name}-${roomType}`;
            const existingVoucher = existingVouchers.find(v => 
              v.type === 'hotel' && 
              v.service_name === hotel.hotel_name && 
              v.service_details?.room_type === roomType
            );
            const voucherNumber = existingVoucher?.voucher_number || await getNextVoucherNumber();
            
            // Aggregate rooms, prices, and extras for this room type
            const totalRooms = allocations.reduce((sum, a) => sum + (a.number_of_rooms || 0), 0);
            const totalSalePrice = allocations.reduce((sum, a) => {
              const basePrice = (a.price_per_night || 0) * (hotel.nights || 1) * (a.number_of_rooms || 1);
              let extrasPrice = 0;
              if (a.extras) {
                extrasPrice += (a.extras.extra_bed_adult?.quantity || 0) * (a.extras.extra_bed_adult?.price || 0) * (hotel.nights || 1);
                extrasPrice += (a.extras.extra_bed_child?.quantity || 0) * (a.extras.extra_bed_child?.price || 0) * (hotel.nights || 1);
                extrasPrice += (a.extras.child_sharing_bed?.quantity || 0) * (a.extras.child_sharing_bed?.price || 0) * (hotel.nights || 1);
                if (a.extras.late_checkout?.enabled) extrasPrice += a.extras.late_checkout?.price || 0;
                if (a.extras.baby_crib?.enabled) extrasPrice += a.extras.baby_crib?.price || 0;
              }
              return sum + basePrice + extrasPrice;
            }, 0);
            const totalNetPrice = allocations.reduce((sum, a) => {
              return sum + ((a.net_price_per_night || 0) * (hotel.nights || 1) * (a.number_of_rooms || 1));
            }, 0);
            
            // Aggregate extras from all allocations of this room type
            const aggregatedExtras = {
              extra_bed_adult: { quantity: 0, price: 0 },
              extra_bed_child: { quantity: 0, price: 0 },
              child_sharing_bed: { quantity: 0, price: 0 },
              baby_crib: { enabled: false, price: 0 },
              late_checkout: { enabled: false, price: 0 }
            };
            
            allocations.forEach(a => {
              if (a.extras) {
                if (a.extras.extra_bed_adult?.quantity) {
                  aggregatedExtras.extra_bed_adult.quantity += a.extras.extra_bed_adult.quantity;
                  if (!aggregatedExtras.extra_bed_adult.price) aggregatedExtras.extra_bed_adult.price = a.extras.extra_bed_adult.price;
                }
                if (a.extras.extra_bed_child?.quantity) {
                  aggregatedExtras.extra_bed_child.quantity += a.extras.extra_bed_child.quantity;
                  if (!aggregatedExtras.extra_bed_child.price) aggregatedExtras.extra_bed_child.price = a.extras.extra_bed_child.price;
                }
                if (a.extras.child_sharing_bed?.quantity) {
                  aggregatedExtras.child_sharing_bed.quantity += a.extras.child_sharing_bed.quantity;
                  if (!aggregatedExtras.child_sharing_bed.price) aggregatedExtras.child_sharing_bed.price = a.extras.child_sharing_bed.price;
                }
                if (a.extras.baby_crib?.enabled) {
                  aggregatedExtras.baby_crib.enabled = true;
                  if (!aggregatedExtras.baby_crib.price) aggregatedExtras.baby_crib.price = a.extras.baby_crib.price;
                }
                if (a.extras.late_checkout?.enabled) {
                  aggregatedExtras.late_checkout.enabled = true;
                  if (!aggregatedExtras.late_checkout.price) aggregatedExtras.late_checkout.price = a.extras.late_checkout.price;
                }
              }
            });
            
            // Filter room assignments for this room type
            const relevantRoomAssignments = hotel.room_assignments ? 
              hotel.room_assignments.filter(ra => {
                // Include room assignments for rooms belonging to this allocation
                return true; // For now include all, can be refined
              }) : [];
            
            vouchers.push({
              voucher_number: voucherNumber,
              type: 'hotel',
              service_name: hotel.hotel_name || t('unknownHotel'),
              service_details: {
                check_in: existingVoucher?.service_details?.check_in || bookingData.travel_dates?.check_in || '',
                check_out: existingVoucher?.service_details?.check_out || bookingData.travel_dates?.check_out || '',
                nights: existingVoucher?.service_details?.nights || hotel.nights || 1,
                rooms: existingVoucher?.service_details?.rooms || totalRooms,
                room_type: existingVoucher?.service_details?.room_type || roomType,
                confirmation_number: existingVoucher?.service_details?.confirmation_number || hotel.confirmation_number || '',
                extras: existingVoucher?.service_details?.extras || aggregatedExtras,
                room_assignments: existingVoucher?.service_details?.room_assignments || relevantRoomAssignments
              },
              participants: [bookingData.client_name],
              sale_price: existingVoucher?.sale_price || totalSalePrice,
              net_price: existingVoucher?.net_price || totalNetPrice,
              status: existingVoucher?.status || 'pending',
              confirmation_number: existingVoucher?.confirmation_number || hotel.confirmation_number || '',
              special_requests: existingVoucher?.special_requests || '',
              payment_due_date: existingVoucher?.payment_due_date || ''
            });
          }
        } else {
          // No group allocations - create single voucher for hotel
          const existingVoucher = existingVouchers.find(v => v.type === 'hotel' && v.service_name === hotel.hotel_name);
          const voucherNumber = existingVoucher?.voucher_number || await getNextVoucherNumber();
          
          const extras = existingVoucher?.service_details?.extras 
            ? JSON.parse(JSON.stringify(existingVoucher.service_details.extras))
            : hotel.extras ? JSON.parse(JSON.stringify(hotel.extras)) : {};
          
          const roomAssignments = existingVoucher?.service_details?.room_assignments 
            ? JSON.parse(JSON.stringify(existingVoucher.service_details.room_assignments))
            : hotel.room_assignments ? JSON.parse(JSON.stringify(hotel.room_assignments)) : [];
          
          const roomType = hotel.room_type || t('standardRoom');
          
          vouchers.push({
            voucher_number: voucherNumber,
            type: 'hotel',
            service_name: hotel.hotel_name || t('unknownHotel'),
            service_details: {
              check_in: existingVoucher?.service_details?.check_in || bookingData.travel_dates?.check_in || '',
              check_out: existingVoucher?.service_details?.check_out || bookingData.travel_dates?.check_out || '',
              nights: existingVoucher?.service_details?.nights || hotel.nights || 1,
              rooms: existingVoucher?.service_details?.rooms || hotel.number_of_rooms || 1,
              room_type: existingVoucher?.service_details?.room_type || roomType,
              confirmation_number: existingVoucher?.service_details?.confirmation_number || hotel.confirmation_number || '',
              extras: extras,
              room_assignments: roomAssignments
            },
            participants: [bookingData.client_name],
            sale_price: existingVoucher?.sale_price || hotel.sale_price || 0,
            net_price: existingVoucher?.net_price || hotel.net_price || 0,
            status: existingVoucher?.status || 'pending',
            confirmation_number: existingVoucher?.confirmation_number || hotel.confirmation_number || '',
            special_requests: existingVoucher?.special_requests || '',
            payment_due_date: existingVoucher?.payment_due_date || ''
          });
        }
      }
    }

    // Generate Flight Vouchers
    if (bookingData.flights_booked?.length > 0) {
      for (const flight of bookingData.flights_booked) {
        const existingVoucher = existingVouchers.find(v => v.type === 'flight' && v.service_name === `${flight.airline} ${flight.flight_number}`);
        const voucherNumber = existingVoucher?.voucher_number || await getNextVoucherNumber();
        
        vouchers.push({
          voucher_number: voucherNumber,
          type: 'flight',
          service_name: `${flight.airline} ${flight.flight_number}`,
          service_details: {
            route: flight.route || '',
            date: flight.date || '',
            departure_time: flight.departure_time || '',
            arrival_time: flight.arrival_time || '',
            passengers: flight.passengers || {}
          },
          participants: [bookingData.client_name],
          sale_price: existingVoucher?.sale_price || flight.total_price || 0,
          net_price: existingVoucher?.net_price || flight.net_price || 0,
          status: existingVoucher?.status || 'pending',
          confirmation_number: existingVoucher?.confirmation_number || '',
          special_requests: existingVoucher?.special_requests || '',
          payment_due_date: existingVoucher?.payment_due_date || ''
        });
      }
    }

    // Generate Attraction Vouchers
    if (bookingData.attractions_booked?.length > 0) {
      for (const attraction of bookingData.attractions_booked) {
        const existingVoucher = existingVouchers.find(v => v.type === 'attraction' && v.service_name === attraction.attraction_name);
        const voucherNumber = existingVoucher?.voucher_number || await getNextVoucherNumber();
        
        vouchers.push({
          voucher_number: voucherNumber,
          type: 'attraction',
          service_name: attraction.attraction_name,
          service_details: {
            date: attraction.date || '',
            participants: attraction.participants || {}
          },
          participants: [bookingData.client_name],
          sale_price: existingVoucher?.sale_price || attraction.total_price || 0,
          net_price: existingVoucher?.net_price || attraction.net_price || 0,
          status: existingVoucher?.status || 'pending',
          confirmation_number: existingVoucher?.confirmation_number || '',
          special_requests: existingVoucher?.special_requests || '',
          payment_due_date: existingVoucher?.payment_due_date || ''
        });
      }
    }

    // Generate Transfer Vouchers
    if (bookingData.transfers_booked?.length > 0) {
      for (const transfer of bookingData.transfers_booked) {
        const existingVoucher = existingVouchers.find(v => v.type === 'transfer' && v.service_name === transfer.route);
        const voucherNumber = existingVoucher?.voucher_number || await getNextVoucherNumber();
        
        vouchers.push({
          voucher_number: voucherNumber,
          type: 'transfer',
          service_name: transfer.route,
          service_details: {
            vehicle_type: transfer.vehicle_type || '',
            date: transfer.date || '',
            notes: transfer.notes || ''
          },
          participants: [bookingData.client_name],
          sale_price: existingVoucher?.sale_price || transfer.price || 0,
          net_price: existingVoucher?.net_price || transfer.net_price || 0,
          status: existingVoucher?.status || 'pending',
          confirmation_number: existingVoucher?.confirmation_number || '',
          special_requests: existingVoucher?.special_requests || '',
          payment_due_date: existingVoucher?.payment_due_date || ''
        });
      }
    }

    console.log('=== FINAL VOUCHERS ===');
    console.log(JSON.stringify(vouchers, null, 2));
    
    return vouchers;
  };

  const handleGenerateVouchers = async () => {
    if (!booking) {
      alert(t('errorNoBookingData'));
      return;
    }

    if (booking.vouchers && booking.vouchers.length > 0) {
      if (!window.confirm(t('confirmRegenerateVouchers'))) {
        return;
      }
    }

    setIsLoading(true);
    try {
      // First, reload the booking to get the latest data from database
      console.log('=== RELOADING BOOKING BEFORE GENERATING VOUCHERS ===');
      const freshBooking = await base44.entities.Booking.get(booking.id).catch(async () => {
        const allBookings = await base44.entities.Booking.list();
        return allBookings.find((b) => b.id === booking.id);
      });
      
      console.log('Fresh booking hotels_booked:', JSON.stringify(freshBooking.hotels_booked, null, 2));
      
      // Pass existing vouchers so we preserve edits
      const generatedVouchers = await generateVouchersFromBooking(freshBooking, freshBooking.vouchers || []);
      
      // Update with just the vouchers field
      await base44.entities.Booking.update(booking.id, { vouchers: generatedVouchers });
      
      // Reload booking to get updated state
      await loadBooking(booking.id);

      alert(t('vouchersGeneratedSuccess', { count: generatedVouchers.length }));
    } catch (error) {
      console.error("Error generating vouchers:", error);
      alert(t('errorGeneratingVouchers', { error: error.message }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditVoucher = async (voucher, index) => {
    if (voucher.type === 'hotel' && booking.hotels_booked?.length > 0) {
        const hotelInfo = booking.hotels_booked.find(h => h.hotel_name === voucher.service_name);
        
        let roomTypes = [];
        
        // First try to get from HotelPricing if hotel_id exists
        if (hotelInfo?.hotel_id) {
            const pricingRecords = await base44.entities.HotelPricing.filter({ hotel_id: hotelInfo.hotel_id });
            roomTypes = [...new Set(pricingRecords.map(p => p.room_type).filter(Boolean))];
        }
        
        // If no pricing records, try from group_allocations
        if (roomTypes.length === 0 && hotelInfo?.group_allocations?.length > 0) {
            roomTypes = [...new Set(hotelInfo.group_allocations.map(g => g.room_type).filter(Boolean))];
        }
        
        // Fallback to hotel's room_type
        if (roomTypes.length === 0 && hotelInfo?.room_type) {
            roomTypes = [hotelInfo.room_type];
        }
        
        setRoomTypesForVoucher(roomTypes);
    } else {
        setRoomTypesForVoucher([]);
    }
    setEditingVoucher({ ...voucher, index });
  };

  const handleSaveVoucher = async (editedVoucherWithIndex) => {
    const { index, ...editedVoucher } = editedVoucherWithIndex;
    try {
      // Deep clone to ensure all nested data is preserved
      const updatedVouchers = JSON.parse(JSON.stringify(booking.vouchers || []));
      const oldVoucher = updatedVouchers[index];
      updatedVouchers[index] = JSON.parse(JSON.stringify(editedVoucher));

      // Also sync extras and room_assignments back to hotels_booked
      const updatedHotels = JSON.parse(JSON.stringify(booking.hotels_booked || []));
      const hotelIndex = updatedHotels.findIndex(h => h.hotel_name === editedVoucher.service_name);
      if (hotelIndex !== -1 && editedVoucher.service_details) {
        updatedHotels[hotelIndex].extras = editedVoucher.service_details.extras || {};
        updatedHotels[hotelIndex].room_assignments = editedVoucher.service_details.room_assignments || [];
      }

      await base44.entities.Booking.update(booking.id, {
        vouchers: updatedVouchers,
        hotels_booked: updatedHotels
      });

      // Create or update outgoing payment if payment_due_date is set
      if (editedVoucher.payment_due_date) {
        // Check if payment already exists for this voucher
        const existingPayments = await base44.entities.Payment.filter({ voucher_number: editedVoucher.voucher_number });
        
        if (existingPayments.length === 0) {
          // Create new outgoing payment
          const paymentSequenceNumber = await getNextPaymentNumber();
          await base44.entities.Payment.create({
            payment_sequence_number: paymentSequenceNumber,
            payment_number: paymentSequenceNumber.toString(),
            payment_type: 'outgoing',
            booking_id: booking.id,
            booking_number: booking.booking_number,
            voucher_number: editedVoucher.voucher_number,
            client_name: editedVoucher.service_name,
            amount: editedVoucher.net_price || 0,
            currency: 'THB',
            payment_method: 'bank_transfer',
            payment_date: editedVoucher.payment_due_date,
            notes: `תשלום אוטומטי לשובר ${editedVoucher.voucher_number} - ${editedVoucher.service_name}`,
            received_by: user?.full_name || user?.username || 'System',
            receipt_sent: false
          });
        } else if (oldVoucher.payment_due_date !== editedVoucher.payment_due_date) {
          // Update existing payment if date changed
          await base44.entities.Payment.update(existingPayments[0].id, {
            payment_date: editedVoucher.payment_due_date,
            amount: editedVoucher.net_price || 0
          });
        }
      }

      await loadBooking(booking.id);
      setEditingVoucher(null);
      alert(t('voucherUpdatedSuccess'));
    } catch (error) {
      console.error("Error updating voucher:", error);
      alert(t('errorUpdatingVoucher', { error: error.message }));
    }
  };

  const handleSendToHotel = (voucher, index) => {
    let hotelEmail = null;
    if (voucher.type === 'hotel') {
        const hotelInfoForVoucher = booking.hotels_booked.find(h => h.hotel_name === voucher.service_name);
        if (hotelInfoForVoucher) {
            const fullHotelInfo = hotels.find(h => h.id === hotelInfoForVoucher.hotel_id);
            hotelEmail = fullHotelInfo?.contact_info?.reservations_email;
        }
    }
    setSendingVoucherInfo({ voucher, index, hotelEmail });
  };

  const handlePrintVouchers = (booking) => {
    if (selectedVouchers.length > 0) {
      // Print only selected vouchers
      const indices = selectedVouchers.join(',');
      const voucherUrl = createPageUrl('VoucherPublicView') + `?id=${booking.id}&voucherIndices=${indices}`;
      window.open(voucherUrl, '_blank');
    } else {
      // Print all vouchers
      const voucherUrl = createPageUrl('VoucherPublicView') + `?id=${booking.id}`;
      window.open(voucherUrl, '_blank');
    }
  };

  const toggleVoucherSelection = (index) => {
    setSelectedVouchers((prev) => 
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  const toggleAllVouchers = () => {
    if (selectedVouchers.length === booking.vouchers?.length) {
      setSelectedVouchers([]);
    } else {
      setSelectedVouchers(booking.vouchers?.map((_, idx) => idx) || []);
    }
  };

  const handleDownloadVoucher = (booking, index) => {
    const voucherUrl = `${window.location.origin}${createPageUrl('VoucherPublicView')}?id=${booking.id}&voucherIndex=${index}`;
    const printWindow = window.open(voucherUrl, '_blank');
    
    if (printWindow) {
      printWindow.addEventListener('load', () => {
        setTimeout(() => {
          printWindow.print();
        }, 1000);
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-12 h-12 animate-spin text-blue-600" />
      </div>);

  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-screen text-center p-4" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="text-red-500 text-6xl mb-4">⚠️</div>
        <h2 className="text-2xl font-bold mb-2">{t('error')}</h2>
        <p className="text-gray-600 mb-4">{error}</p>
        <Link to={createPageUrl('Bookings')}>
          <Button>{t('backToBookings')}</Button>
        </Link>
      </div>);

  }

  if (!booking) {
    return <div className="text-center p-8">{t('bookingNotFound')}</div>;
  }

  return (
    <div className="p-6 bg-gradient-to-br from-gray-50 to-blue-50 min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <Link to={createPageUrl('Bookings')}>
            <Button variant="ghost" className="mb-4 hover:bg-white/50">
              <ArrowRight className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
              {t('backToBookings')}
            </Button>
          </Link>

          <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-3xl font-bold text-gray-800 mb-2">{t('voucherManagement')}</h1>
                <div className="flex items-center gap-4 text-gray-600">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    <span>{t('bookingNumberLabel')} #{booking.booking_number}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    <span>{booking.client_name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-5 h-5" />
                    <span>{safeFormat(booking.travel_dates?.check_in, 'dd/MM/yyyy', dateLocale)} - {safeFormat(booking.travel_dates?.check_out, 'dd/MM/yyyy', dateLocale)}</span>
                  </div>
                </div>
              </div>
              <div className="flex gap-3">
                <Button onClick={handleGenerateVouchers} className="bg-emerald-600 hover:bg-emerald-700 shadow-lg">
                  <Plus className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                  {t('generateVouchers')}
                </Button>
                {booking.vouchers && booking.vouchers.length > 0 &&
                  <>
                    <Button onClick={() => handlePrintVouchers(booking)} variant="outline" className="shadow-lg hover:bg-blue-50">
                      <Printer className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                      {selectedVouchers.length > 0 ? `${t('printSelected')} (${selectedVouchers.length})` : t('printVouchers')}
                    </Button>
                    {booking.vouchers.length > 1 && (
                      <Button onClick={toggleAllVouchers} variant="ghost" size="sm">
                        {selectedVouchers.length === booking.vouchers.length ? t('deselectAll') : t('selectAll')}
                      </Button>
                    )}
                  </>
                }
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow-xl">
            <CardContent className="p-6">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-blue-100 text-sm">{t('totalSaleAmount')}</p>
                  <p className="text-2xl font-bold">฿{booking.total_sale_amount?.toLocaleString() || '0'}</p>
                </div>
                <div className="text-blue-200 text-3xl">💰</div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-600 to-green-700 text-white shadow-xl">
            <CardContent className="p-6">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-green-100 text-sm">{t('totalNetCost')}</p>
                  <p className="text-2xl font-bold">฿{booking.total_net_amount?.toLocaleString() || '0'}</p>
                </div>
                <div className="text-green-200 text-3xl">📊</div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-purple-600 to-purple-700 text-white shadow-xl">
            <CardContent className="p-6">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-purple-100 text-sm">{t('profit')}</p>
                  <p className="text-2xl font-bold">฿{booking.profit?.toLocaleString() || '0'}</p>
                </div>
                <div className="text-purple-200 text-3xl">📈</div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="shadow-xl border-0 bg-white">
          <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-t-lg">
            <div className="flex justify-between items-center">
              <div>
                <CardTitle className="text-2xl text-gray-800">{t('serviceVouchers')} ({booking.vouchers?.length || 0})</CardTitle>
                <CardDescription className="text-gray-600 mt-1">
                  {booking.vouchers && booking.vouchers.length > 0 ?
                    t('vouchersListDescription') :
                    t('noVouchersGenerated')
                  }
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-6">
            {booking.vouchers && booking.vouchers.length > 0 ?
              <div className="space-y-6">
                {booking.vouchers.map((voucher, index) =>
                  <div key={index} className="relative">
                    <Card className={`border-l-4 ${selectedVouchers.includes(index) ? 'border-l-green-500 bg-green-50' : 'border-l-blue-500'} shadow-lg hover:shadow-xl transition-all duration-300 bg-gradient-to-r from-white to-gray-50`}>
                      <CardContent className="p-6">
                        <div className="flex justify-between items-start">
                          <div className="flex items-start gap-3 flex-1">
                            <input
                              type="checkbox"
                              checked={selectedVouchers.includes(index)}
                              onChange={() => toggleVoucherSelection(index)}
                              className="w-5 h-5 mt-1 cursor-pointer"
                            />
                            <div className="flex-1">
                            <div className="flex items-center gap-3 mb-4">
                              <div className={`p-3 rounded-lg bg-gradient-to-r ${getServiceColor(voucher.type)} text-white shadow-lg`}>
                                {getServiceIcon(voucher.type)}
                              </div>
                              <div>
                                <h3 className="text-xl font-bold text-gray-800">{voucher.service_name}</h3>
                                <div className="flex items-center gap-2">
                                  <Badge variant="outline" className="font-mono text-sm">
                                    {voucher.voucher_number}
                                  </Badge>
                                  <Badge className={statusColors[voucher.status] || statusColors.pending}>
                                    {statusLabels[voucher.status] || voucher.status}
                                  </Badge>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                              {voucher.type === 'hotel' && voucher.service_details &&
                                <>
                                  <div className="bg-blue-50 p-3 rounded-lg">
                                    <p className="text-xs text-blue-600 font-medium">{t('stayDates')}</p>
                                    <p className="text-sm font-semibold text-gray-800">
                                      {safeFormat(voucher.service_details.check_in, 'dd/MM/yyyy', dateLocale)} - {safeFormat(voucher.service_details.check_out, 'dd/MM/yyyy', dateLocale)}
                                    </p>
                                  </div>
                                  <div className="bg-green-50 p-3 rounded-lg">
                                    <p className="text-xs text-green-600 font-medium">{t('roomType')}</p>
                                    <p className="text-sm font-semibold text-gray-800">{voucher.service_details.room_type}</p>
                                  </div>
                                  <div className="bg-purple-50 p-3 rounded-lg">
                                    <p className="text-xs text-purple-600 font-medium">{t('roomsAndNights')}</p>
                                    <p className="text-sm font-semibold text-gray-800">
                                      {voucher.service_details.rooms} {t('rooms')} × {voucher.service_details.nights} {t('nights')}
                                    </p>
                                  </div>
                                  {voucher.service_details.confirmation_number &&
                                    <div className="bg-orange-50 p-3 rounded-lg">
                                      <p className="text-xs text-orange-600 font-medium">{t('confirmationNumber')}</p>
                                      <p className="text-sm font-semibold text-gray-800">{voucher.service_details.confirmation_number}</p>
                                    </div>
                                  }
                                </>
                              }
                            </div>

                            {voucher.payment_due_date && (
                              <div className="bg-amber-50 p-3 rounded-lg mb-4 border-l-4 border-l-amber-400">
                                <p className="text-xs text-amber-600 font-medium mb-1">{t('paymentDueDate')}</p>
                                <p className="text-sm font-semibold text-gray-800">{safeFormat(voucher.payment_due_date, 'dd/MM/yyyy', dateLocale)}</p>
                              </div>
                            )}

                            <div className="flex justify-between items-center bg-gray-50 p-4 rounded-lg">
                              <div>
                                <p className="text-sm text-gray-600">{t('salePrice')}</p>
                                <p className="text-xl font-bold text-green-600">฿{voucher.sale_price?.toLocaleString() || '0'}</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-600">{t('netCost')}</p>
                                <p className="text-lg font-semibold text-gray-700">฿{voucher.net_price?.toLocaleString() || '0'}</p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-600">{t('profit')}</p>
                                <p className="text-lg font-semibold text-blue-600">
                                  ฿{((voucher.sale_price || 0) - (voucher.net_price || 0)).toLocaleString()}
                                </p>
                              </div>
                            </div>

                            {voucher.special_requests &&
                              <div className="mt-4 p-3 bg-yellow-50 rounded-lg border-l-4 border-l-yellow-400">
                                <p className="text-xs text-yellow-600 font-medium mb-1">{t('specialRequestsNotes')}</p>
                                <p className="text-sm text-gray-700">{voucher.special_requests}</p>
                              </div>
                            }
                            </div>
                          </div>

                          <div className="flex flex-col gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleEditVoucher(voucher, index)}
                              className="hover:bg-blue-50 border-blue-200">

                              <Edit className={`w-4 h-4 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                              {t('edit')}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDownloadVoucher(booking, index)}
                              className="hover:bg-green-50 border-green-200 text-green-700">

                              <Download className={`w-4 h-4 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                              {t('download')}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleSendToHotel(voucher, index)}
                              className="hover:bg-teal-50 border-teal-200 text-teal-700">

                              <Send className={`w-4 h-4 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                              {t('sendToHotel')}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div> :

              <div className="text-center py-12">
                <div className="text-6xl mb-4">📄</div>
                <h3 className="text-xl font-semibold text-gray-600 mb-2">{t('noVouchersGeneratedYet')}</h3>
                <p className="text-gray-500 mb-6">{t('clickGenerateVouchers')}</p>
              </div>
            }
          </CardContent>
        </Card>
      </div>

      {editingVoucher &&
        <VoucherEditModal
          voucher={editingVoucher}
          onSave={handleSaveVoucher}
          onCancel={() => setEditingVoucher(null)}
          roomTypes={roomTypesForVoucher} 
          t={t}
          participants={booking.participants_list || []} />

      }

      {sendingVoucherInfo &&
        <SendEmailModal
          booking={booking}
          voucher={sendingVoucherInfo.voucher}
          index={sendingVoucherInfo.index}
          onClose={() => setSendingVoucherInfo(null)}
          hotelEmail={sendingVoucherInfo.hotelEmail} 
          t={t} />
      }
    </div>);
}