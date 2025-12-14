import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowRight, Save, UserPlus, Trash2, Users, Bed } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, parseISO, isValid } from 'date-fns';

import { base44 } from '@/api/base44Client';
import { useLanguage } from '../language/LanguageProvider';

const safeFormat = (dateInput, formatStr = 'dd/MM/yyyy', { fallback = 'לא הוגדר' } = {}) => {
  if (!dateInput) return fallback;
  try {
    const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
    if (!isValid(date)) return fallback;
    return format(date, formatStr);
  } catch (error) {
    return fallback;
  }
};

export default function BookingForm({ booking, onSave, onCancel, user }) { // Changed onSubmit to onSave
    const { t, isRTL } = useLanguage();
    const [formData, setFormData] = useState({
        client_name: "",
        client_email: "",
        client_phone: "",
        travel_dates: { check_in: "", check_out: "" },
        participants_list: [], // New field
        hotels_booked: [], // **וידוא שזה תמיד מערך**
        flights_booked: [],
        attractions_booked: [],
        transfers_booked: [],
        total_sale_amount: 0,
        total_net_amount: 0,
        profit: 0,
        payment_status: 'pending',
        booking_status: 'active',
        internal_notes: "",
        booking_number: "", // New field
        vouchers: [], // New field, assuming vouchers are part of the booking data
    });
    const [newParticipant, setNewParticipant] = useState({ title: 'Mr', full_name: '' });
    const [suppliers, setSuppliers] = useState([]);

    // Load suppliers on mount
    useEffect(() => {
        const loadSuppliers = async () => {
            try {
                const suppliersData = await base44.entities.Supplier.list();
                setSuppliers(suppliersData || []);
            } catch (error) {
                console.error('Error loading suppliers:', error);
            }
        };
        loadSuppliers();
    }, []);

    // Auto-calculate financial summary whenever prices change
    useEffect(() => {
        const totalSale = 
            (formData.hotels_booked || []).reduce((sum, hotel) => sum + (parseFloat(hotel.sale_price) || 0), 0) +
            (formData.flights_booked || []).reduce((sum, flight) => sum + (parseFloat(flight.total_price) || 0), 0) +
            (formData.attractions_booked || []).reduce((sum, attr) => sum + (parseFloat(attr.total_price) || 0), 0) +
            (formData.transfers_booked || []).reduce((sum, trans) => sum + (parseFloat(trans.price) || 0), 0);
        
        const totalNet = 
            (formData.hotels_booked || []).reduce((sum, hotel) => sum + (parseFloat(hotel.net_price) || 0), 0) +
            (formData.flights_booked || []).reduce((sum, flight) => sum + (parseFloat(flight.net_price) || 0), 0) +
            (formData.attractions_booked || []).reduce((sum, attr) => sum + (parseFloat(attr.net_price) || 0), 0) +
            (formData.transfers_booked || []).reduce((sum, trans) => sum + (parseFloat(trans.net_price) || 0), 0);
        
        setFormData(prev => ({
            ...prev,
            total_sale_amount: totalSale,
            total_net_amount: totalNet,
            profit: totalSale - totalNet
        }));
    }, [formData.hotels_booked, formData.flights_booked, formData.attractions_booked, formData.transfers_booked]);

    // Initialize form data when booking prop changes - runs once per booking
    useEffect(() => {
        if (!booking) return;
        
        console.log('=== INITIALIZING BOOKING FORM ===');
        console.log('Booking hotels_booked:', JSON.stringify(booking.hotels_booked, null, 2));
        
        // Deep copy hotels with all their data including extras and room_assignments
        const hotelsWithData = (booking.hotels_booked || []).map(hotel => {
            // Deep copy the entire hotel object
            const hotelCopy = JSON.parse(JSON.stringify(hotel));
            
            console.log(`Hotel ${hotel.hotel_name}:`);
            console.log('  extras:', hotelCopy.extras);
            console.log('  group_allocations:', hotelCopy.group_allocations);
            console.log('  room_assignments:', hotelCopy.room_assignments);
            
            // אם יש group_allocations, צבור את ה-extras מכל ההרכבים
            let finalExtras = {
                extra_bed_adult: { quantity: 0, price: 0 },
                extra_bed_child: { quantity: 0, price: 0 },
                child_sharing_bed: { quantity: 0, price: 0 },
                baby_crib: { enabled: false, price: 0 },
                late_checkout: { enabled: false, price: 0 }
            };
            
            console.log(`  Processing extras for ${hotel.hotel_name}:`);
            console.log('    Has group_allocations:', !!hotelCopy.group_allocations);
            console.log('    group_allocations length:', hotelCopy.group_allocations?.length);
            
            if (hotelCopy.group_allocations && hotelCopy.group_allocations.length > 0) {
                hotelCopy.group_allocations.forEach((allocation, idx) => {
                    console.log(`    Group ${idx} (${allocation.group_name}):`);
                    console.log('      extras:', allocation.extras);
                    if (allocation.extras) {
                        // צבור כמויות
                        const adultBeds = allocation.extras.extra_bed_adult?.quantity || 0;
                        const childBeds = allocation.extras.extra_bed_child?.quantity || 0;
                        const sharingBeds = allocation.extras.child_sharing_bed?.quantity || 0;
                        
                        console.log(`      extra_bed_adult: ${adultBeds}`);
                        console.log(`      extra_bed_child: ${childBeds}`);
                        
                        finalExtras.extra_bed_adult.quantity += adultBeds;
                        finalExtras.extra_bed_child.quantity += childBeds;
                        finalExtras.child_sharing_bed.quantity += sharingBeds;
                        
                        // שמור מחיר מהפעם הראשונה שיש ערך
                        if (finalExtras.extra_bed_adult.price === 0 && allocation.extras.extra_bed_adult?.price) {
                            finalExtras.extra_bed_adult.price = allocation.extras.extra_bed_adult.price;
                        }
                        if (finalExtras.extra_bed_child.price === 0 && allocation.extras.extra_bed_child?.price) {
                            finalExtras.extra_bed_child.price = allocation.extras.extra_bed_child.price;
                        }
                        if (finalExtras.child_sharing_bed.price === 0 && allocation.extras.child_sharing_bed?.price) {
                            finalExtras.child_sharing_bed.price = allocation.extras.child_sharing_bed.price;
                        }
                        
                        // boolean extras
                        if (allocation.extras.baby_crib?.enabled) {
                            finalExtras.baby_crib.enabled = true;
                            if (finalExtras.baby_crib.price === 0 && allocation.extras.baby_crib.price) {
                                finalExtras.baby_crib.price = allocation.extras.baby_crib.price;
                            }
                        }
                        if (allocation.extras.late_checkout?.enabled) {
                            finalExtras.late_checkout.enabled = true;
                            if (finalExtras.late_checkout.price === 0 && allocation.extras.late_checkout.price) {
                                finalExtras.late_checkout.price = allocation.extras.late_checkout.price;
                            }
                        }
                    }
                });
                console.log('    FINAL AGGREGATED extras:', finalExtras);
            } else if (hotelCopy.extras) {
                console.log('    No group_allocations, using direct extras:', hotelCopy.extras);
                // אם אין group_allocations, קח מ-extras הקיים
                Object.keys(hotelCopy.extras).forEach(key => {
                    if (hotelCopy.extras[key]) {
                        finalExtras[key] = { ...finalExtras[key], ...hotelCopy.extras[key] };
                    }
                });
            }
            
            return {
                ...hotelCopy,
                extras: finalExtras,
                room_assignments: hotelCopy.room_assignments || [],
                status: hotelCopy.status || 'not_sent'
            };
        });

        setFormData({
            client_name: booking.client_name || "",
            client_email: booking.client_email || "",
            client_phone: booking.client_phone || "",
            travel_dates: booking.travel_dates || { check_in: "", check_out: "" },
            participants_list: booking.participants_list ? JSON.parse(JSON.stringify(booking.participants_list)) : [],
            hotels_booked: hotelsWithData,
            flights_booked: booking.flights_booked ? JSON.parse(JSON.stringify(booking.flights_booked)) : [],
            attractions_booked: booking.attractions_booked ? JSON.parse(JSON.stringify(booking.attractions_booked)) : [],
            transfers_booked: booking.transfers_booked ? JSON.parse(JSON.stringify(booking.transfers_booked)) : [],
            total_sale_amount: booking.total_sale_amount || 0,
            total_net_amount: booking.total_net_amount || 0,
            profit: booking.profit || 0,
            payment_status: booking.payment_status || 'pending',
            booking_status: booking.booking_status || 'active',
            internal_notes: booking.internal_notes || "",
            booking_number: booking.booking_number || "",
            vouchers: booking.vouchers ? JSON.parse(JSON.stringify(booking.vouchers)) : [],
        });
    }, [booking]);

    const getNextBookingNumber = async () => {
        try {
            // חפש רשומת מספור הזמנות
            let bookingNumberRecord = await base44.entities.BookingNumber.filter({ type: 'booking' });
            
            if (bookingNumberRecord.length === 0) {
                // צור רשומה ראשונה - מתחיל מ-100 במקום 1000
                bookingNumberRecord = await base44.entities.BookingNumber.create({ type: 'booking', last_number: 99 });
                bookingNumberRecord = [bookingNumberRecord];
            }

            const nextNumber = bookingNumberRecord[0].last_number + 1;
            
            // עדכן את המספר האחרון
            await base44.entities.BookingNumber.update(bookingNumberRecord[0].id, { last_number: nextNumber });
            
            // החזר מספר קצר וידידותי (החל מ-100)
            return nextNumber.toString();
        } catch (error) {
            console.error('Error getting next booking number:', error);
            return (100 + Math.floor(Math.random() * 1000)).toString(); // fallback מ-100
        }
    };

    const getNextVoucherNumber = async () => {
        try {
            // חפש רשומת מספור שוברים
            let voucherNumberRecord = await base44.entities.BookingNumber.filter({ type: 'voucher' });
            
            if (voucherNumberRecord.length === 0) {
                // צור רשומה ראשונה - מתחיל מ-100
                voucherNumberRecord = await base44.entities.BookingNumber.create({ type: 'voucher', last_number: 99 });
                voucherNumberRecord = [voucherNumberRecord];
            }

            const nextNumber = voucherNumberRecord[0].last_number + 1;
            
            // עדכן את המספר האחרון
            await base44.entities.BookingNumber.update(voucherNumberRecord[0].id, { last_number: nextNumber });
            
            // החזר VN + מספר קצר
            return `VN${nextNumber}`;
        } catch (error) {
            console.error('Error getting next voucher number:', error);
            return `VN${100 + Math.floor(Math.random() * 1000)}`; // fallback מ-100
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleHotelChange = (index, field, value) => {
        setFormData(prev => {
            // Deep clone to preserve extras and room_assignments
            const newHotels = JSON.parse(JSON.stringify(prev.hotels_booked || []));
            
            if (field === 'sale_price' || field === 'net_price') {
                newHotels[index][field] = parseFloat(value) || 0;
            } else if (field === 'supplier_id') {
                const selectedSupplier = suppliers.find(s => s.id === value);
                newHotels[index].supplier_id = value;
                newHotels[index].supplier_name = selectedSupplier?.name || '';
            } else {
                newHotels[index][field] = value;
            }
            
            return { 
                ...prev, 
                hotels_booked: newHotels
            };
        });
    };

    const handleAddParticipant = () => {
        if (newParticipant.full_name.trim() !== '') {
            setFormData(prev => ({
                ...prev,
                participants_list: [...(prev.participants_list || []), newParticipant]
            }));
            setNewParticipant({ title: 'Mr', full_name: '' });
        }
    };

    const handleRemoveParticipant = (index) => {
        setFormData(prev => ({
            ...prev,
            participants_list: (prev.participants_list || []).filter((_, i) => i !== index)
        }));
    };

    const handleExtrasChange = (hotelIndex, extraType, field, value) => {
        setFormData(prev => {
            const newHotels = JSON.parse(JSON.stringify(prev.hotels_booked || []));
            const hotel = newHotels[hotelIndex];
            
            if (!hotel) return prev;
            
            // Initialize extras if not exists
            if (!hotel.extras) {
                hotel.extras = {
                    extra_bed_adult: { quantity: 0, price: 0 },
                    extra_bed_child: { quantity: 0, price: 0 },
                    child_sharing_bed: { quantity: 0, price: 0 },
                    baby_crib: { enabled: false, price: 0 },
                    late_checkout: { enabled: false, price: 0 }
                };
            }
            
            // Initialize specific extra if not exists
            if (!hotel.extras[extraType]) {
                if (extraType === 'baby_crib' || extraType === 'late_checkout') {
                    hotel.extras[extraType] = { enabled: false, price: 0 };
                } else {
                    hotel.extras[extraType] = { quantity: 0, price: 0 };
                }
            }
            
            hotel.extras[extraType][field] = value;
            
            return { ...prev, hotels_booked: newHotels };
        });
    };

    const handleRoomAssignment = (hotelIndex, roomNumber, participant, isAssigned) => {
        console.log('=== handleRoomAssignment called ===');
        console.log('hotelIndex:', hotelIndex, 'roomNumber:', roomNumber, 'isAssigned:', isAssigned);
        console.log('participant:', participant);
        
        setFormData(prev => {
            // Deep clone to avoid mutation issues
            const newHotels = JSON.parse(JSON.stringify(prev.hotels_booked || []));
            const hotel = newHotels[hotelIndex];
            
            if (!hotel) {
                console.error('Hotel not found at index:', hotelIndex);
                return prev;
            }
            
            // Initialize room_assignments if not exists
            if (!hotel.room_assignments || !Array.isArray(hotel.room_assignments)) {
                hotel.room_assignments = [];
            }
            
            // Find or create room entry
            let roomEntryIndex = hotel.room_assignments.findIndex(r => r.room_number === roomNumber);
            if (roomEntryIndex === -1) {
                hotel.room_assignments.push({ room_number: roomNumber, guests: [] });
                roomEntryIndex = hotel.room_assignments.length - 1;
            }
            
            const roomEntry = hotel.room_assignments[roomEntryIndex];
            if (!roomEntry.guests || !Array.isArray(roomEntry.guests)) {
                roomEntry.guests = [];
            }
            
            if (isAssigned) {
                // Add guest if not already present
                const alreadyExists = roomEntry.guests.some(g => g.full_name === participant.full_name);
                if (!alreadyExists) {
                    roomEntry.guests.push({ 
                        title: participant.title, 
                        full_name: participant.full_name 
                    });
                }
            } else {
                // Remove guest
                roomEntry.guests = roomEntry.guests.filter(g => g.full_name !== participant.full_name);
            }
            
            console.log('=== AFTER UPDATE ===');
            console.log('Hotel:', hotel.hotel_name);
            console.log('room_assignments:', JSON.stringify(hotel.room_assignments, null, 2));
            
            // Return new state with updated hotels
            return { 
                ...prev, 
                hotels_booked: newHotels 
            };
        });
    };
    
    // Check if guest is assigned to a room
    const isGuestAssignedToRoom = (hotel, roomNumber, participantFullName) => {
        if (!hotel.room_assignments || !Array.isArray(hotel.room_assignments)) {
            return false;
        }
        const roomEntry = hotel.room_assignments.find(r => r.room_number === roomNumber);
        if (!roomEntry || !roomEntry.guests) {
            return false;
        }
        return roomEntry.guests.some(g => g.full_name === participantFullName);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        let bookingNumber;
        if (booking && booking.booking_number) {
            bookingNumber = booking.booking_number;
        } else {
            bookingNumber = await getNextBookingNumber();
        }

        const vouchersWithNumbers = await Promise.all(
            (formData.vouchers || []).map(async (voucher) => {
                if (!voucher.voucher_number) {
                    const voucherNumber = await getNextVoucherNumber();
                    return { ...voucher, voucher_number: voucherNumber };
                }
                return voucher;
            })
        );

        // Deep clone hotels to ensure extras and room_assignments are saved
        const hotelsToSave = (formData.hotels_booked || []).map(hotel => {
            const cloned = JSON.parse(JSON.stringify(hotel));
            console.log(`=== SAVING Hotel ${hotel.hotel_name} ===`);
            console.log('  extras:', cloned.extras);
            console.log('  room_assignments:', cloned.room_assignments);
            return cloned;
        });
        
        // Build data explicitly from current formData state
        const dataToSave = {
            client_name: formData.client_name,
            client_email: formData.client_email,
            client_phone: formData.client_phone,
            travel_dates: formData.travel_dates,
            participants_list: JSON.parse(JSON.stringify(formData.participants_list || [])),
            hotels_booked: hotelsToSave,
            flights_booked: formData.flights_booked || [],
            attractions_booked: formData.attractions_booked || [],
            transfers_booked: formData.transfers_booked || [],
            total_sale_amount: formData.total_sale_amount,
            total_net_amount: formData.total_net_amount,
            profit: formData.profit,
            payment_status: formData.payment_status,
            booking_status: formData.booking_status,
            internal_notes: formData.internal_notes,
            booking_number: bookingNumber,
            vouchers: vouchersWithNumbers,
            assigned_agent: user?.username || user?.full_name
        };

        console.log('=== FINAL DATA TO SAVE ===');
        console.log('hotels_booked:', JSON.stringify(dataToSave.hotels_booked, null, 2));
        onSave(dataToSave);
    };

    return (
        <div className="p-8 bg-gray-50 min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="max-w-4xl mx-auto">
                <div className="flex items-center justify-between mb-8">
                    <h1 className="text-3xl font-bold text-gray-900">
                        {booking ? t('editBookingTitle') : t('newBookingTitle')}
                    </h1>
                    <Button variant="ghost" onClick={onCancel}>
                        <ArrowRight className={`w-5 h-5 ${isRTL ? 'ml-2' : 'mr-2'}`} /> 
                        {t('back')}
                    </Button>
                </div>
                
                <form onSubmit={handleSubmit} className="space-y-6">
                    <Card>
                        <CardHeader><CardTitle>{t('clientDetails')}</CardTitle></CardHeader>
                        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <Label htmlFor="client_name">{t('clientName')}</Label>
                                <Input 
                                    id="client_name" 
                                    name="client_name" 
                                    value={formData.client_name} 
                                    onChange={handleChange} 
                                />
                            </div>
                            <div>
                                <Label htmlFor="client_email">{t('clientEmail')}</Label>
                                <Input 
                                    id="client_email" 
                                    name="client_email" 
                                    type="email" 
                                    value={formData.client_email} 
                                    onChange={handleChange} 
                                />
                            </div>
                            <div>
                                <Label htmlFor="client_phone">{t('clientPhone')}</Label>
                                <Input 
                                    id="client_phone" 
                                    name="client_phone" 
                                    value={formData.client_phone} 
                                    onChange={handleChange} 
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader><CardTitle>{t('passengerList', { defaultValue: 'רשימת נוסעים' })}</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                {(formData.participants_list || []).map((p, index) => (
                                    <div key={index} className="flex items-center justify-between p-2 bg-gray-100 rounded-md">
                                        <span className="font-mono text-sm">{p.title}. {p.full_name}</span>
                                        <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveParticipant(index)}>
                                            <Trash2 className="w-4 h-4 text-red-500" />
                                        </Button>
                                    </div>
                                ))}
                                {(!formData.participants_list || formData.participants_list.length === 0) && (
                                    <p className="text-gray-500 text-sm">{t('noParticipantsAdded', { defaultValue: 'לא נוספו נוסעים עדיין.' })}</p>
                                )}
                            </div>
                            <div className="flex items-end gap-2 pt-2 border-t">
                                <div className="w-24">
                                    <Label htmlFor="participant_title">{t('title', { defaultValue: 'תואר' })}</Label>
                                    <Select 
                                        value={newParticipant.title} 
                                        onValueChange={(v) => setNewParticipant(p => ({...p, title: v}))}
                                    >
                                        <SelectTrigger id="participant_title"><SelectValue/></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Mr">{t('Mr', { defaultValue: 'Mr' })}</SelectItem>
                                            <SelectItem value="Mrs">{t('Mrs', { defaultValue: 'Mrs' })}</SelectItem>
                                            <SelectItem value="Ms">{t('Ms', { defaultValue: 'Ms' })}</SelectItem>
                                            <SelectItem value="Infant">{t('Infant', { defaultValue: 'Infant' })}</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex-1">
                                    <Label htmlFor="participant_name">{t('fullName', { defaultValue: 'שם מלא (אנגלית)' })}</Label>
                                    <Input
                                        id="participant_name"
                                        placeholder="John Doe"
                                        value={newParticipant.full_name}
                                        onChange={(e) => setNewParticipant(p => ({...p, full_name: e.target.value}))}
                                    />
                                </div>
                                <Button type="button" onClick={handleAddParticipant}>
                                    <UserPlus className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                                    {t('add', { defaultValue: 'הוסף' })}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Flights */}
                    {formData.flights_booked && formData.flights_booked.length > 0 && (
                        <Card>
                            <CardHeader><CardTitle>טיסות מוזמנות</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                {formData.flights_booked.map((flight, index) => (
                                    <div key={index} className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                            <div>
                                                <Label className="text-xs">חברת תעופה</Label>
                                                <Input 
                                                    value={flight.airline || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.flights_booked];
                                                        updated[index].airline = e.target.value;
                                                        setFormData(prev => ({...prev, flights_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">מספר טיסה</Label>
                                                <Input 
                                                    value={flight.flight_number || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.flights_booked];
                                                        updated[index].flight_number = e.target.value;
                                                        setFormData(prev => ({...prev, flights_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                            <div>
                                                <Label className="text-xs">נתיב</Label>
                                                <Input 
                                                    value={flight.route || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.flights_booked];
                                                        updated[index].route = e.target.value;
                                                        setFormData(prev => ({...prev, flights_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">תאריך</Label>
                                                <Input 
                                                    type="date"
                                                    value={flight.date || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.flights_booked];
                                                        updated[index].date = e.target.value;
                                                        setFormData(prev => ({...prev, flights_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-3">
                                            <div>
                                                <Label className="text-xs">מבוגרים</Label>
                                                <Input 
                                                    type="number"
                                                    value={flight.passengers?.adults || 0} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.flights_booked];
                                                        updated[index].passengers = {...(updated[index].passengers || {}), adults: parseInt(e.target.value) || 0};
                                                        setFormData(prev => ({...prev, flights_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">ילדים</Label>
                                                <Input 
                                                    type="number"
                                                    value={flight.passengers?.children || 0} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.flights_booked];
                                                        updated[index].passengers = {...(updated[index].passengers || {}), children: parseInt(e.target.value) || 0};
                                                        setFormData(prev => ({...prev, flights_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">תינוקות</Label>
                                                <Input 
                                                    type="number"
                                                    value={flight.passengers?.infants || 0} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.flights_booked];
                                                        updated[index].passengers = {...(updated[index].passengers || {}), infants: parseInt(e.target.value) || 0};
                                                        setFormData(prev => ({...prev, flights_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <Label className="text-xs">מחיר מכירה (฿)</Label>
                                                <Input 
                                                    type="number"
                                                    value={flight.total_price || 0}
                                                    onChange={(e) => {
                                                        const updated = [...formData.flights_booked];
                                                        updated[index].total_price = parseFloat(e.target.value) || 0;
                                                        setFormData(prev => ({...prev, flights_booked: updated}));
                                                    }}
                                                    className="font-semibold text-green-600"
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">מחיר נטו (฿)</Label>
                                                <Input 
                                                    type="number"
                                                    value={flight.net_price || 0}
                                                    onChange={(e) => {
                                                        const updated = [...formData.flights_booked];
                                                        updated[index].net_price = parseFloat(e.target.value) || 0;
                                                        setFormData(prev => ({...prev, flights_booked: updated}));
                                                    }}
                                                    className="font-semibold text-blue-600"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex justify-end mt-3">
                                            <Button 
                                                type="button"
                                                variant="ghost" 
                                                size="sm"
                                                onClick={() => {
                                                    const updated = formData.flights_booked.filter((_, i) => i !== index);
                                                    setFormData(prev => ({...prev, flights_booked: updated}));
                                                }}
                                            >
                                                <Trash2 className="w-4 h-4 text-red-500" />
                                            </Button>
                                            </div>
                                            </div>
                                            ))}
                                            </CardContent>
                                            </Card>
                                            )}

                                            {/* Attractions */}
                    {formData.attractions_booked && formData.attractions_booked.length > 0 && (
                        <Card>
                            <CardHeader><CardTitle>אטרקציות מוזמנות</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                {formData.attractions_booked.map((attraction, index) => (
                                    <div key={index} className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                            <div>
                                                <Label className="text-xs">שם האטרקציה</Label>
                                                <Input 
                                                    value={attraction.attraction_name || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.attractions_booked];
                                                        updated[index].attraction_name = e.target.value;
                                                        setFormData(prev => ({...prev, attractions_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">תאריך</Label>
                                                <Input 
                                                    type="date"
                                                    value={attraction.date || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.attractions_booked];
                                                        updated[index].date = e.target.value;
                                                        setFormData(prev => ({...prev, attractions_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-3">
                                            <div>
                                                <Label className="text-xs">מבוגרים</Label>
                                                <Input 
                                                    type="number"
                                                    value={attraction.participants?.adults || 0} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.attractions_booked];
                                                        updated[index].participants = {...(updated[index].participants || {}), adults: parseInt(e.target.value) || 0};
                                                        setFormData(prev => ({...prev, attractions_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">ילדים</Label>
                                                <Input 
                                                    type="number"
                                                    value={attraction.participants?.children || 0} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.attractions_booked];
                                                        updated[index].participants = {...(updated[index].participants || {}), children: parseInt(e.target.value) || 0};
                                                        setFormData(prev => ({...prev, attractions_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">תינוקות</Label>
                                                <Input 
                                                    type="number"
                                                    value={attraction.participants?.infants || 0} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.attractions_booked];
                                                        updated[index].participants = {...(updated[index].participants || {}), infants: parseInt(e.target.value) || 0};
                                                        setFormData(prev => ({...prev, attractions_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <Label className="text-xs">מחיר מכירה (฿)</Label>
                                                <Input 
                                                    type="number"
                                                    value={attraction.total_price || 0}
                                                    onChange={(e) => {
                                                        const updated = [...formData.attractions_booked];
                                                        updated[index].total_price = parseFloat(e.target.value) || 0;
                                                        setFormData(prev => ({...prev, attractions_booked: updated}));
                                                    }}
                                                    className="font-semibold text-green-600"
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">מחיר נטו (฿)</Label>
                                                <Input 
                                                    type="number"
                                                    value={attraction.net_price || 0}
                                                    onChange={(e) => {
                                                        const updated = [...formData.attractions_booked];
                                                        updated[index].net_price = parseFloat(e.target.value) || 0;
                                                        setFormData(prev => ({...prev, attractions_booked: updated}));
                                                    }}
                                                    className="font-semibold text-blue-600"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex justify-end mt-3">
                                            <Button 
                                                type="button"
                                                variant="ghost" 
                                                size="sm"
                                                onClick={() => {
                                                    const updated = formData.attractions_booked.filter((_, i) => i !== index);
                                                    setFormData(prev => ({...prev, attractions_booked: updated}));
                                                }}
                                            >
                                                <Trash2 className="w-4 h-4 text-red-500" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    )}

                    {/* Transfers */}
                    {formData.transfers_booked && formData.transfers_booked.length > 0 && (
                        <Card>
                            <CardHeader><CardTitle>הסעות מוזמנות</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                {formData.transfers_booked.map((transfer, index) => (
                                    <div key={index} className="p-4 bg-orange-50 rounded-lg border border-orange-200">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                            <div>
                                                <Label className="text-xs">נתיב</Label>
                                                <Input 
                                                    value={transfer.route || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.transfers_booked];
                                                        updated[index].route = e.target.value;
                                                        setFormData(prev => ({...prev, transfers_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">סוג רכב</Label>
                                                <Input 
                                                    value={transfer.vehicle_type || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.transfers_booked];
                                                        updated[index].vehicle_type = e.target.value;
                                                        setFormData(prev => ({...prev, transfers_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                                            <div>
                                                <Label className="text-xs">תאריך</Label>
                                                <Input 
                                                    type="date"
                                                    value={transfer.date || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.transfers_booked];
                                                        updated[index].date = e.target.value;
                                                        setFormData(prev => ({...prev, transfers_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">הערות</Label>
                                                <Input 
                                                    value={transfer.notes || ''} 
                                                    onChange={(e) => {
                                                        const updated = [...formData.transfers_booked];
                                                        updated[index].notes = e.target.value;
                                                        setFormData(prev => ({...prev, transfers_booked: updated}));
                                                    }}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <Label className="text-xs">מחיר מכירה (฿)</Label>
                                                <Input 
                                                    type="number"
                                                    value={transfer.price || 0}
                                                    onChange={(e) => {
                                                        const updated = [...formData.transfers_booked];
                                                        updated[index].price = parseFloat(e.target.value) || 0;
                                                        setFormData(prev => ({...prev, transfers_booked: updated}));
                                                    }}
                                                    className="font-semibold text-green-600"
                                                />
                                            </div>
                                            <div>
                                                <Label className="text-xs">מחיר נטו (฿)</Label>
                                                <Input 
                                                    type="number"
                                                    value={transfer.net_price || 0}
                                                    onChange={(e) => {
                                                        const updated = [...formData.transfers_booked];
                                                        updated[index].net_price = parseFloat(e.target.value) || 0;
                                                        setFormData(prev => ({...prev, transfers_booked: updated}));
                                                    }}
                                                    className="font-semibold text-blue-600"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex justify-end mt-3">
                                            <Button 
                                                type="button"
                                                variant="ghost" 
                                                size="sm"
                                                onClick={() => {
                                                    const updated = formData.transfers_booked.filter((_, i) => i !== index);
                                                    setFormData(prev => ({...prev, transfers_booked: updated}));
                                                }}
                                            >
                                                <Trash2 className="w-4 h-4 text-red-500" />
                                            </Button>
                                            </div>
                                            </div>
                                            ))}
                                            </CardContent>
                                            </Card>
                                            )}

                                            <Card>
                        <CardHeader><CardTitle>{t('bookedHotels')}</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            {(formData.hotels_booked || []).map((hotel, index) => (
                                <div key={index} className="p-4 border rounded-lg space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h4 className="font-bold text-lg">{hotel.hotel_name || t('hotel')}</h4>
                                        <span className="text-sm text-gray-500">
                                            {hotel.room_type} • {
                                                hotel.group_allocations && hotel.group_allocations.length > 0 
                                                    ? hotel.group_allocations.reduce((sum, alloc) => sum + (alloc.number_of_rooms || 0), 0)
                                                    : (hotel.number_of_rooms || 1)
                                            } חדרים × {hotel.nights || 1} לילות
                                        </span>
                                    </div>
                                    
                                    <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                                        <div>
                                            <Label>כמות חדרים</Label>
                                            <Input 
                                                type="number"
                                                min="1"
                                                value={
                                                    hotel.group_allocations && hotel.group_allocations.length > 0 
                                                        ? hotel.group_allocations.reduce((sum, alloc) => sum + (alloc.number_of_rooms || 0), 0)
                                                        : (hotel.number_of_rooms || 1)
                                                }
                                                onChange={(e) => {
                                                    const newTotal = parseInt(e.target.value) || 1;
                                                    // אם יש group_allocations, עדכן את הראשון
                                                    if (hotel.group_allocations && hotel.group_allocations.length > 0) {
                                                        const updated = [...formData.hotels_booked];
                                                        updated[index].group_allocations[0].number_of_rooms = newTotal;
                                                        setFormData(prev => ({ ...prev, hotels_booked: updated }));
                                                    } else {
                                                        handleHotelChange(index, 'number_of_rooms', newTotal);
                                                    }
                                                }}
                                            />
                                        </div>
                                        <div>
                                            <Label>{t('confirmationNumber')}</Label>
                                            <Input 
                                                value={hotel.confirmation_number || ''} 
                                                onChange={(e) => handleHotelChange(index, 'confirmation_number', e.target.value)} 
                                            />
                                        </div>
                                        <div>
                                            <Label>{t('status')}</Label>
                                            <Select 
                                                value={hotel.status || 'not_sent'} 
                                                onValueChange={(v) => handleHotelChange(index, 'status', v)}
                                            >
                                                <SelectTrigger><SelectValue/></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="not_sent">טרם נשלח</SelectItem>
                                                    <SelectItem value="pending">{t('pending')}</SelectItem>
                                                    <SelectItem value="confirmed">{t('confirmed')}</SelectItem>
                                                    <SelectItem value="cancelled">{t('cancelled')}</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div>
                                            <Label>ספק</Label>
                                            <Select 
                                                value={hotel.supplier_id || 'none'} 
                                                onValueChange={(v) => handleHotelChange(index, 'supplier_id', v === 'none' ? '' : v)}
                                            >
                                                <SelectTrigger><SelectValue placeholder="בחר ספק"/></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="none">בחר ספק</SelectItem>
                                                    {suppliers.map(supplier => (
                                                        <SelectItem key={supplier.id} value={supplier.id}>
                                                            {supplier.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div>
                                            <Label>{t('salePrice')}</Label>
                                            <Input 
                                                type="number" 
                                                value={hotel.sale_price || ''} 
                                                onChange={(e) => handleHotelChange(index, 'sale_price', e.target.value)} 
                                            />
                                        </div>
                                        <div>
                                            <Label>{t('netPrice')}</Label>
                                            <Input 
                                                type="number" 
                                                value={hotel.net_price || ''} 
                                                onChange={(e) => handleHotelChange(index, 'net_price', e.target.value)} 
                                            />
                                        </div>
                                    </div>

                                    {/* Extras Section - Always Editable */}
                                    <div className="bg-amber-50 p-3 rounded-lg border border-amber-200">
                                        <Label className="text-amber-800 font-semibold mb-2 block">תוספות לחדר (Extras)</Label>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                            <div className="bg-white p-2 rounded border">
                                                <Label className="text-xs text-gray-600">מיטה נוספת מבוגר</Label>
                                                <div className="flex gap-2 mt-1">
                                                    <Input
                                                        type="number"
                                                        placeholder="כמות"
                                                        className="w-16 h-8 text-sm"
                                                        value={hotel.extras?.extra_bed_adult?.quantity || 0}
                                                        onChange={(e) => handleExtrasChange(index, 'extra_bed_adult', 'quantity', parseInt(e.target.value) || 0)}
                                                    />
                                                    <Input
                                                        type="number"
                                                        placeholder="מחיר"
                                                        className="flex-1 h-8 text-sm"
                                                        value={hotel.extras?.extra_bed_adult?.price || 0}
                                                        onChange={(e) => handleExtrasChange(index, 'extra_bed_adult', 'price', parseFloat(e.target.value) || 0)}
                                                    />
                                                </div>
                                            </div>
                                            <div className="bg-white p-2 rounded border">
                                                <Label className="text-xs text-gray-600">מיטה נוספת ילד</Label>
                                                <div className="flex gap-2 mt-1">
                                                    <Input
                                                        type="number"
                                                        placeholder="כמות"
                                                        className="w-16 h-8 text-sm"
                                                        value={hotel.extras?.extra_bed_child?.quantity || 0}
                                                        onChange={(e) => handleExtrasChange(index, 'extra_bed_child', 'quantity', parseInt(e.target.value) || 0)}
                                                    />
                                                    <Input
                                                        type="number"
                                                        placeholder="מחיר"
                                                        className="flex-1 h-8 text-sm"
                                                        value={hotel.extras?.extra_bed_child?.price || 0}
                                                        onChange={(e) => handleExtrasChange(index, 'extra_bed_child', 'price', parseFloat(e.target.value) || 0)}
                                                    />
                                                </div>
                                            </div>
                                            <div className="bg-white p-2 rounded border">
                                                <Label className="text-xs text-gray-600">ילד חולק מיטה</Label>
                                                <div className="flex gap-2 mt-1">
                                                    <Input
                                                        type="number"
                                                        placeholder="כמות"
                                                        className="w-16 h-8 text-sm"
                                                        value={hotel.extras?.child_sharing_bed?.quantity || 0}
                                                        onChange={(e) => handleExtrasChange(index, 'child_sharing_bed', 'quantity', parseInt(e.target.value) || 0)}
                                                    />
                                                    <Input
                                                        type="number"
                                                        placeholder="מחיר"
                                                        className="flex-1 h-8 text-sm"
                                                        value={hotel.extras?.child_sharing_bed?.price || 0}
                                                        onChange={(e) => handleExtrasChange(index, 'child_sharing_bed', 'price', parseFloat(e.target.value) || 0)}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                                            <div className="bg-white p-2 rounded border flex items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={hotel.extras?.baby_crib?.enabled || false}
                                                    onChange={(e) => handleExtrasChange(index, 'baby_crib', 'enabled', e.target.checked)}
                                                    className="w-4 h-4"
                                                />
                                                <Label className="text-xs text-gray-600">עריסה לתינוק</Label>
                                                <Input
                                                    type="number"
                                                    placeholder="מחיר"
                                                    className="w-24 h-8 text-sm"
                                                    value={hotel.extras?.baby_crib?.price || 0}
                                                    onChange={(e) => handleExtrasChange(index, 'baby_crib', 'price', parseFloat(e.target.value) || 0)}
                                                    disabled={!hotel.extras?.baby_crib?.enabled}
                                                />
                                            </div>
                                            <div className="bg-white p-2 rounded border flex items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={hotel.extras?.late_checkout?.enabled || false}
                                                    onChange={(e) => handleExtrasChange(index, 'late_checkout', 'enabled', e.target.checked)}
                                                    className="w-4 h-4"
                                                />
                                                <Label className="text-xs text-gray-600">צ'ק אאוט מאוחר</Label>
                                                <Input
                                                    type="number"
                                                    placeholder="מחיר"
                                                    className="w-24 h-8 text-sm"
                                                    value={hotel.extras?.late_checkout?.price || 0}
                                                    onChange={(e) => handleExtrasChange(index, 'late_checkout', 'price', parseFloat(e.target.value) || 0)}
                                                    disabled={!hotel.extras?.late_checkout?.enabled}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Room Assignments */}
                                    {((hotel.group_allocations && hotel.group_allocations.length > 0 
                                        ? hotel.group_allocations.reduce((sum, alloc) => sum + (alloc.number_of_rooms || 0), 0)
                                        : (hotel.number_of_rooms || 1)) > 0) && formData.participants_list?.length > 0 && (
                                        <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                                            <div className="flex items-center gap-2 mb-3">
                                                <Users className="w-4 h-4 text-blue-600" />
                                                <Label className="text-blue-800 font-semibold">חלוקה לחדרים:</Label>
                                            </div>
                                            <div className="space-y-3">
                                                {Array.from({ 
                                                    length: hotel.group_allocations && hotel.group_allocations.length > 0 
                                                        ? hotel.group_allocations.reduce((sum, alloc) => sum + (alloc.number_of_rooms || 0), 0)
                                                        : (hotel.number_of_rooms || 1)
                                                }).map((_, roomIdx) => {
                                                    const roomNumber = roomIdx + 1;
                                                    // Get current room from the hotel object in formData
                                                    const currentRoom = hotel.room_assignments?.find(r => r.room_number === roomNumber);
                                                    const guestCount = currentRoom?.guests?.length || 0;
                                                    
                                                    return (
                                                        <div key={`hotel-${index}-room-${roomNumber}`} className="bg-white p-3 rounded border">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <Bed className="w-4 h-4 text-gray-500" />
                                                                <span className="font-medium text-sm">חדר {roomNumber}</span>
                                                                {guestCount > 0 && (
                                                                    <span className="text-xs text-blue-600">({guestCount} אורחים)</span>
                                                                )}
                                                            </div>
                                                            <div className="flex flex-wrap gap-2">
                                                                {formData.participants_list.map((participant, pIdx) => {
                                                                    // Use our helper function to check assignment status from current formData
                                                                    const isAssigned = isGuestAssignedToRoom(hotel, roomNumber, participant.full_name);
                                                                    const uniqueKey = `hotel-${index}-room-${roomNumber}-participant-${pIdx}-${participant.full_name}`;
                                                                    
                                                                    return (
                                                                        <label 
                                                                            key={uniqueKey} 
                                                                            className={`flex items-center gap-1.5 px-2 py-1 rounded cursor-pointer text-xs border transition-colors ${
                                                                                isAssigned ? 'bg-blue-100 border-blue-400' : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                                                                            }`}
                                                                        >
                                                                            <input 
                                                                                type="checkbox"
                                                                                checked={isAssigned}
                                                                                onChange={(e) => {
                                                                                    e.stopPropagation();
                                                                                    handleRoomAssignment(index, roomNumber, participant, e.target.checked);
                                                                                }}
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
                                </div>
                            ))}
                            
                            {(!formData.hotels_booked || formData.hotels_booked.length === 0) && (
                                <div className="text-center py-8 text-gray-500">
                                    <p>{t('noHotelsBookedYet')}</p>
                                    <p className="text-sm">{t('hotelsAddedAutomatically')}</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader><CardTitle>{t('financialSummary')}</CardTitle></CardHeader>
                        <CardContent className="grid grid-cols-3 gap-4">
                            <div className="p-4 bg-blue-100 rounded-lg">
                                <Label className="text-blue-800">{t('totalSaleAmount')}</Label>
                                <p className="text-2xl font-bold text-blue-900">
                                    ฿{(formData.total_sale_amount || 0).toLocaleString()}
                                </p>
                            </div>
                            <div className="p-4 bg-yellow-100 rounded-lg">
                                <Label className="text-yellow-800">{t('totalNetAmount')}</Label>
                                <p className="text-2xl font-bold text-yellow-900">
                                    ฿{(formData.total_net_amount || 0).toLocaleString()}
                                </p>
                            </div>
                            <div className="p-4 bg-green-100 rounded-lg">
                                <Label className="text-green-800">{t('profit')}</Label>
                                <p className="text-2xl font-bold text-green-900">
                                    ฿{(formData.profit || 0).toLocaleString()}
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader><CardTitle>{t('statusesAndNotes')}</CardTitle></CardHeader>
                        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <Label>{t('bookingStatus')}</Label>
                                <Select 
                                    value={formData.booking_status} 
                                    onValueChange={(v) => setFormData(p=>({...p, booking_status: v}))}
                                >
                                    <SelectTrigger><SelectValue/></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">{t('active')}</SelectItem>
                                        <SelectItem value="completed">{t('completed')}</SelectItem>
                                        <SelectItem value="cancelled">{t('cancelled')}</SelectItem>
                                        <SelectItem value="modified">{t('modified')}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label>{t('paymentStatus')}</Label>
                                <Select 
                                    value={formData.payment_status} 
                                    onValueChange={(v) => setFormData(p=>({...p, payment_status: v}))}
                                >
                                    <SelectTrigger><SelectValue/></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="pending">{t('pending')}</SelectItem>
                                        <SelectItem value="partial">{t('partial')}</SelectItem>
                                        <SelectItem value="paid">{t('paid')}</SelectItem>
                                        <SelectItem value="refunded">{t('refunded')}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="col-span-full">
                                <Label>{t('internalNotes')}</Label>
                                <Textarea 
                                    name="internal_notes" 
                                    value={formData.internal_notes} 
                                    onChange={handleChange} 
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <div className="flex justify-end gap-4">
                        <Button type="button" variant="outline" onClick={onCancel}>{t('cancel')}</Button>
                        <Button type="submit">
                            <Save className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                            {t('saveChanges')}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}