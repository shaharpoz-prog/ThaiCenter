export const isPublic = false;

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '../components/auth/AuthProvider';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Plus, Search, MoreHorizontal, Edit, Trash2, Copy, FileText, Send, CheckCircle, Clock, AlertTriangle, RefreshCw, Layers, Table as TableIcon, BookOpen, CalendarCheck, Eye, DollarSign } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { format, parseISO, isValid, differenceInDays } from 'date-fns';
import { he } from 'date-fns/locale';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLanguage } from '../components/language/LanguageProvider';


const safeFormat = (dateInput, formatStr = 'dd/MM/yyyy') => {
    if (!dateInput) return 'לא הוגדר';
    try {
        const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
        return isValid(date) ? format(date, formatStr, { locale: he }) : 'תאריך לא תקין';
    } catch (error) {
        return 'תאריך לא תקין';
    }
};

const calculateNights = (checkIn, checkOut) => {
    if (!checkIn || !checkOut) return 0;
    try {
        const checkInDate = parseISO(checkIn);
        const checkOutDate = parseISO(checkOut);
        return isValid(checkInDate) && isValid(checkOutDate) ? differenceInDays(checkOutDate, checkInDate) : 0;
    } catch {
        return 0;
    }
};

const calculateHotelTotal = (hotel, nights) => {
    if (!hotel || !nights) return 0;
    
    // אם יש group_allocations, חשב לפי הרכבים
    if (hotel.group_allocations && hotel.group_allocations.length > 0) {
        return hotel.group_allocations.reduce((sum, allocation) => {
            let allocationTotal = (allocation.price_per_night || 0) * nights * (allocation.number_of_rooms || 1);
            if (allocation.extras) {
                allocationTotal += (allocation.extras.extra_bed_adult?.quantity || 0) * (allocation.extras.extra_bed_adult?.price || 0) * nights;
                allocationTotal += (allocation.extras.extra_bed_child?.quantity || 0) * (allocation.extras.extra_bed_child?.price || 0) * nights;
                allocationTotal += (allocation.extras.child_sharing_bed?.quantity || 0) * (allocation.extras.child_sharing_bed?.price || 0) * nights;
                if (allocation.extras.late_checkout?.enabled) allocationTotal += allocation.extras.late_checkout?.price || 0;
                if (allocation.extras.baby_crib?.enabled) allocationTotal += allocation.extras.baby_crib?.price || 0;
            }
            return sum + allocationTotal;
        }, 0);
    }
    
    // fallback למבנה ישן
    let basePrice = (hotel.price_per_night || 0) * nights * (hotel.number_of_rooms || 1);
    let extrasPrice = 0;
    if (hotel.extras) {
        const { extra_bed_adult, extra_bed_child, late_checkout, child_sharing_bed } = hotel.extras;
        if (extra_bed_adult?.quantity > 0) extrasPrice += extra_bed_adult.quantity * (extra_bed_adult.price || 0) * nights;
        if (extra_bed_child?.quantity > 0) extrasPrice += extra_bed_child.quantity * (extra_bed_child.price || 0) * nights;
        if (child_sharing_bed?.quantity > 0) extrasPrice += child_sharing_bed.quantity * (child_sharing_bed.price || 0) * nights;
        if (late_checkout?.enabled) extrasPrice += late_checkout.price || 0;
    }
    return basePrice + extrasPrice;
};

const calculateQuoteTotalPrice = (quote) => {
    if (!quote || !quote.destinations) return 0;
    
    return quote.destinations.reduce((total, dest) => {
        const nights = calculateNights(dest.check_in, dest.check_out);
        
        // מלונות
        const hotelTotal = (dest.hotels || []).reduce((sum, hotel) =>
            hotel.is_selected ? sum + calculateHotelTotal(hotel, nights) : sum, 0
        );
        
        // אטרקציות
        const attractionTotal = (dest.attractions || []).reduce((sum, item) => {
            if (item.group_allocations && item.group_allocations.length > 0) {
                return sum + item.group_allocations.reduce((groupSum, allocation) => {
                    return groupSum + 
                        (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                        (allocation.children || 0) * (allocation.price_per_child || 0) +
                        (allocation.infants || 0) * (allocation.price_per_infant || 0);
                }, 0);
            }
            const participants = item.participants || { adults: 0, children: 0, infants: 0 };
            return sum + 
                (participants.adults || 0) * (item.price_per_adult || 0) +
                (participants.children || 0) * (item.price_per_child || 0) +
                (participants.infants || 0) * (item.price_per_infant || 0);
        }, 0);
        
        // טיסות
        const flightTotal = (dest.flights || []).reduce((sum, item) => {
            if (item.group_allocations && item.group_allocations.length > 0) {
                return sum + item.group_allocations.reduce((groupSum, allocation) => {
                    return groupSum + 
                        (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                        (allocation.children || 0) * (allocation.price_per_child || 0) +
                        (allocation.infants || 0) * (allocation.price_per_infant || 0);
                }, 0);
            }
            const passengers = item.passengers || { adults: 0, children: 0, infants: 0 };
            return sum + 
                (passengers.adults || 0) * (item.price_per_adult || 0) +
                (passengers.children || 0) * (item.price_per_child || 0) +
                (passengers.infants || 0) * (item.price_per_infant || 0);
        }, 0);
        
        // הסעות
        const transferTotal = (dest.transfers || []).reduce((sum, item) => {
            if (item.group_allocations && item.group_allocations.length > 0) {
                return sum + item.group_allocations.reduce((groupSum, allocation) => {
                    return groupSum + (allocation.price_per_group || 0);
                }, 0);
            }
            return sum + (item.price || 0);
        }, 0);
        
        return total + hotelTotal + attractionTotal + flightTotal + transferTotal;
    }, 0);
};


export default function Quotes() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [quotes, setQuotes] = useState([]);
    const [hotels, setHotels] = useState([]);
    const [destinations, setDestinations] = useState([]);
    const [allAgents, setAllAgents] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [agentFilter, setAgentFilter] = useState("all");
    const [error, setError] = useState(null);
    const [viewMode, setViewMode] = useState('cards');

    const loadData = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const quotesData = await base44.entities.Quote.list('-created_date');
            const hotelsData = await base44.entities.Hotel.list();
            const destinationsData = await base44.entities.Destination.list();
            const agentsData = await base44.entities.InternalUser.list();
            
            setQuotes(quotesData || []);
            setHotels(hotelsData || []);
            setDestinations(destinationsData || []);
            setAllAgents(agentsData.filter(u => ['admin', 'manager', 'user'].includes(u.role)) || []);
        } catch (err) {
            console.error("Error loading quotes data:", err);
            setError("שגיאה בטעינת הצעות המחיר. נסה לרענן את העמוד.");
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (user) {
            loadData();
        }
    }, [user, loadData]);

    const handleConvertToBooking = async (quote) => {
        if (quote.status === 'converted') {
            alert('הצעה זו כבר הומרה להזמנה.');
            return;
        }
        
        if (!window.confirm(`האם אתה בטוח שברצונך להפוך את הצעת מחיר ${quote.quote_number} להזמנה?`)) {
            return;
        }

        const hotels_booked = [];
        let total_sale_amount = 0;
        let total_net_amount = 0;

        console.log('=== CONVERTING QUOTE TO BOOKING ===');
        console.log('Quote destinations:', JSON.stringify(quote.destinations, null, 2));

        if (quote.destinations && Array.isArray(quote.destinations)) {
            quote.destinations.forEach(dest => {
                if (dest.hotels && Array.isArray(dest.hotels)) {
                    dest.hotels.forEach(hotel => {
                        // Only include selected hotels
                        if (hotel.is_selected === false) return;
                        
                        console.log(`\n=== Processing hotel: ${hotel.hotel_name} ===`);
                        console.log('Original hotel.extras:', JSON.stringify(hotel.extras, null, 2));
                        
                        const nights = calculateNights(dest.check_in, dest.check_out);
                        
                        // חישוב מחירים תומך ב-group_allocations
                        let salePriceForHotel = 0;
                        let netPriceForHotel = 0;
                        
                        if (hotel.group_allocations && hotel.group_allocations.length > 0) {
                            hotel.group_allocations.forEach(allocation => {
                                const allocationSale = (allocation.price_per_night || 0) * nights * (allocation.number_of_rooms || 1);
                                const allocationNet = (allocation.net_price_per_night || 0) * nights * (allocation.number_of_rooms || 1);
                                
                                let extrasSale = 0;
                                let extrasNet = 0;
                                if (allocation.extras) {
                                    extrasSale += (allocation.extras.extra_bed_adult?.quantity || 0) * (allocation.extras.extra_bed_adult?.price || 0) * nights;
                                    extrasSale += (allocation.extras.extra_bed_child?.quantity || 0) * (allocation.extras.extra_bed_child?.price || 0) * nights;
                                    extrasSale += (allocation.extras.child_sharing_bed?.quantity || 0) * (allocation.extras.child_sharing_bed?.price || 0) * nights;
                                    if (allocation.extras.late_checkout?.enabled) extrasSale += allocation.extras.late_checkout?.price || 0;
                                    if (allocation.extras.baby_crib?.enabled) extrasSale += allocation.extras.baby_crib?.price || 0;
                                    
                                    // נניח שהתוספות הן גם בעלות נטו (אפשר לשנות לוגיקה אם צריך)
                                    extrasNet = extrasSale;
                                }
                                
                                salePriceForHotel += allocationSale + extrasSale;
                                netPriceForHotel += allocationNet + extrasNet;
                            });
                        } else {
                            // fallback למבנה ישן
                            salePriceForHotel = calculateHotelTotal(hotel, nights);
                            const netPricePerNight = hotel.net_price_per_night ?? hotel.price_per_night ?? 0;
                            netPriceForHotel = netPricePerNight * nights * (hotel.number_of_rooms || 1);
                        }

                        total_sale_amount += salePriceForHotel;
                        total_net_amount += netPriceForHotel;

                        // העברת group_allocations והתוספות מההצעה להזמנה
                        const hotelEntry = {
                            hotel_id: hotel.hotel_id,
                            hotel_name: hotel.hotel_name,
                            room_type: hotel.room_type,
                            nights: nights,
                            number_of_rooms: hotel.number_of_rooms || 1,
                            sale_price: salePriceForHotel,
                            net_price: netPriceForHotel,
                            confirmation_number: '',
                            status: 'pending',
                            room_assignments: []
                        };
                        
                        // אם יש group_allocations, העתק אותם עם כל ה-extras שלהם
                        if (hotel.group_allocations && hotel.group_allocations.length > 0) {
                            hotelEntry.group_allocations = JSON.parse(JSON.stringify(hotel.group_allocations));

                            // צבור את כל ה-extras מכל ההרכבים למבנה extras כללי ברמת המלון
                            const aggregatedExtras = {
                                extra_bed_adult: { quantity: 0, price: 0 },
                                extra_bed_child: { quantity: 0, price: 0 },
                                child_sharing_bed: { quantity: 0, price: 0 },
                                baby_crib: { enabled: false, price: 0 },
                                late_checkout: { enabled: false, price: 0 }
                            };

                            console.log('=== AGGREGATING EXTRAS FOR HOTEL:', hotel.hotel_name);
                            hotel.group_allocations.forEach((allocation, idx) => {
                                console.log(`  Group ${idx}:`, allocation.group_name);
                                console.log('    extras:', allocation.extras);
                                if (allocation.extras) {
                                    // מיטה נוספת מבוגר
                                    if ((allocation.extras.extra_bed_adult?.quantity || 0) > 0) {
                                        console.log('    Adding extra_bed_adult:', allocation.extras.extra_bed_adult.quantity);
                                        aggregatedExtras.extra_bed_adult.quantity += allocation.extras.extra_bed_adult.quantity;
                                        // שמור מחיר רק אם זה הפעם הראשונה
                                        if (aggregatedExtras.extra_bed_adult.price === 0 && allocation.extras.extra_bed_adult.price) {
                                            aggregatedExtras.extra_bed_adult.price = allocation.extras.extra_bed_adult.price;
                                        }
                                    }

                                    // מיטה נוספת ילד
                                    if ((allocation.extras.extra_bed_child?.quantity || 0) > 0) {
                                        console.log('    Adding extra_bed_child:', allocation.extras.extra_bed_child.quantity);
                                        aggregatedExtras.extra_bed_child.quantity += allocation.extras.extra_bed_child.quantity;
                                        if (aggregatedExtras.extra_bed_child.price === 0 && allocation.extras.extra_bed_child.price) {
                                            aggregatedExtras.extra_bed_child.price = allocation.extras.extra_bed_child.price;
                                        }
                                    }

                                    // ילד חולק מיטה
                                    if ((allocation.extras.child_sharing_bed?.quantity || 0) > 0) {
                                        console.log('    Adding child_sharing_bed:', allocation.extras.child_sharing_bed.quantity);
                                        aggregatedExtras.child_sharing_bed.quantity += allocation.extras.child_sharing_bed.quantity;
                                        if (aggregatedExtras.child_sharing_bed.price === 0 && allocation.extras.child_sharing_bed.price) {
                                            aggregatedExtras.child_sharing_bed.price = allocation.extras.child_sharing_bed.price;
                                        }
                                    }

                                    // עריסה לתינוק
                                    if (allocation.extras.baby_crib?.enabled) {
                                        console.log('    Adding baby_crib');
                                        aggregatedExtras.baby_crib.enabled = true;
                                        if (aggregatedExtras.baby_crib.price === 0 && allocation.extras.baby_crib.price) {
                                            aggregatedExtras.baby_crib.price = allocation.extras.baby_crib.price;
                                        }
                                    }

                                    // צ'ק אאוט מאוחר
                                    if (allocation.extras.late_checkout?.enabled) {
                                        console.log('    Adding late_checkout');
                                        aggregatedExtras.late_checkout.enabled = true;
                                        if (aggregatedExtras.late_checkout.price === 0 && allocation.extras.late_checkout.price) {
                                            aggregatedExtras.late_checkout.price = allocation.extras.late_checkout.price;
                                        }
                                    }
                                }
                            });

                            console.log('  Final aggregated extras:', aggregatedExtras);
                            hotelEntry.extras = aggregatedExtras;

                            // עדכון number_of_rooms להיות הסכום מכל ההרכבים
                            hotelEntry.number_of_rooms = hotel.group_allocations.reduce((sum, alloc) => sum + (alloc.number_of_rooms || 0), 0);
                            console.log('  Total rooms:', hotelEntry.number_of_rooms);
                        } else if (hotel.extras) {
                            // fallback - אם אין group_allocations, העתק extras ישירות
                            hotelEntry.extras = JSON.parse(JSON.stringify(hotel.extras));
                        } else {
                            // אם אין extras בכלל, צור מבנה ריק
                            hotelEntry.extras = {
                                extra_bed_adult: { quantity: 0, price: 0 },
                                extra_bed_child: { quantity: 0, price: 0 },
                                child_sharing_bed: { quantity: 0, price: 0 },
                                baby_crib: { enabled: false, price: 0 },
                                late_checkout: { enabled: false, price: 0 }
                            };
                        }
                        
                        console.log('Converted hotel entry:', JSON.stringify(hotelEntry, null, 2));
                        hotels_booked.push(hotelEntry);
                    });
                }
            });
        }
        
        console.log('=== FINAL hotels_booked ===');
        console.log(JSON.stringify(hotels_booked, null, 2));
        
        const overallCheckIn = quote.travel_dates?.check_in ? parseISO(quote.travel_dates.check_in) : new Date();
        const overallCheckOut = quote.travel_dates?.check_out ? parseISO(quote.travel_dates.check_out) : new Date(Date.now() + 86400000);

        // מיזוג כל ההרכבים להרכב אחד מאוחד
        const mergedParticipantGroup = {
            id: '1',
            adults: 0,
            children: 0,
            infants: 0,
            child_ages: []
        };

        if (quote.participant_groups && quote.participant_groups.length > 0) {
            quote.participant_groups.forEach(group => {
                mergedParticipantGroup.adults += (group.adults || 0);
                mergedParticipantGroup.children += (group.children || 0);
                mergedParticipantGroup.infants += (group.infants || 0);
                if (group.child_ages && Array.isArray(group.child_ages)) {
                    mergedParticipantGroup.child_ages.push(...group.child_ages);
                }
            });
        }

        // Collect flights, attractions, transfers from quote
        const flights = quote.destinations?.flatMap(dest => 
            (dest.flights || []).map(flight => {
                // חישוב סכום עם תמיכה ב-group_allocations
                let totalPrice = 0;
                let totalNetPrice = 0;
                
                // חישוב סה"כ נוסעים מכל ההרכבים
                let totalPassengers = { adults: 0, children: 0, infants: 0 };
                
                if (flight.group_allocations && flight.group_allocations.length > 0) {
                    flight.group_allocations.forEach(allocation => {
                        totalPrice += (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                                     (allocation.children || 0) * (allocation.price_per_child || 0) +
                                     (allocation.infants || 0) * (allocation.price_per_infant || 0);
                        totalNetPrice += totalPrice * 0.8; // או חישוב נטו ספציפי
                        
                        totalPassengers.adults += allocation.adults || 0;
                        totalPassengers.children += allocation.children || 0;
                        totalPassengers.infants += allocation.infants || 0;
                    });
                } else {
                    totalPassengers = flight.passengers || { adults: 0, children: 0, infants: 0 };
                    const totalAdults = totalPassengers.adults * (flight.price_per_adult || 0);
                    const totalChildren = totalPassengers.children * (flight.price_per_child || 0);
                    const totalInfants = totalPassengers.infants * (flight.price_per_infant || 0);
                    totalPrice = totalAdults + totalChildren + totalInfants;
                    totalNetPrice = totalPrice * 0.8;
                }
                
                return {
                    airline: flight.airline,
                    flight_number: flight.flight_number,
                    route: flight.route,
                    date: flight.date,
                    departure_time: flight.departure_time,
                    arrival_time: flight.arrival_time,
                    passengers: totalPassengers,
                    total_price: totalPrice,
                    net_price: totalNetPrice
                };
            })
        ) || [];

        const attractions = quote.destinations?.flatMap(dest => 
            (dest.attractions || []).map(attraction => {
                // חישוב סכום עם תמיכה ב-group_allocations
                let totalPrice = 0;
                let totalNetPrice = 0;
                
                // חישוב סה"כ משתתפים מכל ההרכבים
                let totalParticipants = { adults: 0, children: 0, infants: 0 };
                
                if (attraction.group_allocations && attraction.group_allocations.length > 0) {
                    attraction.group_allocations.forEach(allocation => {
                        totalPrice += (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                                     (allocation.children || 0) * (allocation.price_per_child || 0) +
                                     (allocation.infants || 0) * (allocation.price_per_infant || 0);
                        totalNetPrice += totalPrice * 0.8;
                        
                        totalParticipants.adults += allocation.adults || 0;
                        totalParticipants.children += allocation.children || 0;
                        totalParticipants.infants += allocation.infants || 0;
                    });
                } else {
                    totalParticipants = attraction.participants || { adults: 0, children: 0, infants: 0 };
                    const totalAdults = totalParticipants.adults * (attraction.price_per_adult || 0);
                    const totalChildren = totalParticipants.children * (attraction.price_per_child || 0);
                    const totalInfants = totalParticipants.infants * (attraction.price_per_infant || 0);
                    totalPrice = totalAdults + totalChildren + totalInfants;
                    totalNetPrice = totalPrice * 0.8;
                }
                
                return {
                    attraction_id: attraction.attraction_id,
                    attraction_name: attraction.attraction_name,
                    date: attraction.date,
                    participants: totalParticipants,
                    total_price: totalPrice,
                    net_price: totalNetPrice
                };
            })
        ) || [];

        const transfers = quote.destinations?.flatMap(dest => 
            (dest.transfers || []).map(transfer => {
                // חישוב סכום עם תמיכה ב-group_allocations
                let totalPrice = 0;
                let totalNetPrice = 0;
                
                if (transfer.group_allocations && transfer.group_allocations.length > 0) {
                    transfer.group_allocations.forEach(allocation => {
                        totalPrice += allocation.price_per_group || 0;
                        totalNetPrice += (allocation.price_per_group || 0) * 0.8;
                    });
                } else {
                    totalPrice = transfer.price || 0;
                    totalNetPrice = totalPrice * 0.8;
                }
                
                return {
                    route: transfer.route,
                    vehicle_type: transfer.vehicle_type,
                    date: transfer.date,
                    price: totalPrice,
                    net_price: totalNetPrice,
                    notes: transfer.notes
                };
            })
        ) || [];

        // Update totals to include all services
        total_sale_amount += flights.reduce((sum, f) => sum + (f.total_price || 0), 0) +
                           attractions.reduce((sum, a) => sum + (a.total_price || 0), 0) +
                           transfers.reduce((sum, t) => sum + (t.price || 0), 0);
        
        total_net_amount += flights.reduce((sum, f) => sum + (f.net_price || 0), 0) +
                          attractions.reduce((sum, a) => sum + (a.net_price || 0), 0) +
                          transfers.reduce((sum, t) => sum + (t.net_price || 0), 0);

        const newBookingData = {
            quote_id: quote.id,
            booking_number: `BK-${Date.now()}`,
            client_name: quote.client_name,
            client_email: quote.client_email,
            client_phone: quote.client_phone,
            travel_dates: {
                check_in: overallCheckIn.toISOString().split('T')[0],
                check_out: overallCheckOut.toISOString().split('T')[0],
            },
            participant_groups: [mergedParticipantGroup],
            hotels_booked: hotels_booked,
            flights_booked: flights,
            attractions_booked: attractions,
            transfers_booked: transfers,
            vouchers: [],
            total_sale_amount,
            total_net_amount,
            profit: total_sale_amount - total_net_amount,
            payment_status: 'pending',
            booking_status: 'active',
            assigned_agent: quote.assigned_agent || user?.full_name || user?.username,
            internal_notes: `הזמנה נוצרה מהצעת מחיר ${quote.quote_number}`
        };

        try {
            await base44.entities.Booking.create(newBookingData);
            await base44.entities.Quote.update(quote.id, { status: 'converted' });
            alert(`ההצעה הומרה להזמנה בהצלחה! נוצרה הזמנה עם ${hotels_booked.length} מלונות.`);
            loadData();
        } catch (error) {
            console.error("Error converting quote to booking:", error);
            alert(`שגיאה בהמרת הצעה להזמנה: ${error.message}`);
        }
    };
    
    const handleCreateAvailabilityCheck = async (quote) => {
        if (!quote.destinations || quote.destinations.length === 0) {
            alert("אין מלונות בהצעה זו כדי לבדוק זמינות.");
            return;
        }

        const hotelsToCheck = quote.destinations.flatMap(dest => 
            (dest.hotels || []).map(hotel => ({
                hotel_id: hotel.hotel_id,
                hotel_name: hotel.hotel_name,
                check_in: dest.check_in,
                check_out: dest.check_out,
                room_type: hotel.room_type,
                guests: (quote.participant_groups || []).reduce((sum, group) => sum + (group.adults || 0) + (group.children || 0), 0)
            }))
        ).filter(h => h.hotel_id);

        if (hotelsToCheck.length === 0) {
            alert("לא נמצאו מלונות משויכים בהצעה זו.");
            return;
        }

        const newCheckData = {
            quote_id: quote.id,
            requested_by: user.full_name || user.username,
            hotels_to_check: hotelsToCheck,
            priority: 'medium',
            status: 'pending',
            due_date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
        };

        try {
            await base44.entities.AvailabilityCheck.create(newCheckData);
            alert(`בקשה לבדיקת זמינות נשלחה עבור ${hotelsToCheck.length} מלונות.`);
        } catch (error) {
            console.error("Error creating availability check:", error);
            alert(`שגיאה ביצירת בקשת זמינות: ${error.message}`);
        }
    };

    const handleToggleShowTotalPrice = async (quote) => {
        try {
            const newShowTotalPrice = !quote.show_total_price;
            await base44.entities.Quote.update(quote.id, { show_total_price: newShowTotalPrice });
            alert(newShowTotalPrice ? 'ההצעה תציג כעת את הסה"כ לתשלום ללקוח' : 'הסה"כ לתשלום הוסתר מההצעה');
            loadData();
        } catch (error) {
            console.error("Error toggling show_total_price:", error);
            alert('שגיאה בעדכון ההצעה');
        }
    };

    const handleDuplicateQuote = async (quote) => {
        try {
            const newQuoteData = { ...quote };
            delete newQuoteData.id;
            delete newQuoteData.created_date;
            delete newQuoteData.updated_date;
            newQuoteData.quote_number = `QC-${Date.now()}`;
            newQuoteData.status = 'draft';
            await base44.entities.Quote.create(newQuoteData);
            loadData();
        } catch (error) {
            console.error("Error duplicating quote:", error);
            alert('שגיאה בשכפול הצעת המחיר.');
        }
    };

    const handleDeleteQuote = async (quoteId) => {
        if (window.confirm("האם אתה בטוח שברצונך למחוק הצעה זו?")) {
            try {
                await base44.entities.Quote.delete(quoteId);
                loadData();
            } catch (error) {
                console.error("Error deleting quote:", error);
                alert('שגיאה במחיקת הצעת המחיר.');
            }
        }
    };

    const filteredQuotes = useMemo(() => {
        return quotes.filter(quote => {
            const matchesSearch = quote.client_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                  quote.quote_number?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesStatus = statusFilter === "all" || quote.status === statusFilter;
            const matchesAgent = agentFilter === "all" || 
                quote.assigned_agent?.toLowerCase() === agentFilter?.toLowerCase() || 
                allAgents.find(a => (a.username?.toLowerCase() || a.full_name?.toLowerCase()) === agentFilter?.toLowerCase())?.full_name?.toLowerCase() === quote.assigned_agent?.toLowerCase();
            return matchesSearch && matchesStatus && matchesAgent;
        });
    }, [quotes, searchTerm, statusFilter, agentFilter, allAgents]);

    const statusColors = {
        draft: "bg-gray-100 text-gray-800",
        sent: "bg-blue-100 text-blue-800",
        approved: "bg-green-100 text-green-800",
        rejected: "bg-red-100 text-red-800",
        converted: "bg-teal-100 text-teal-800",
        summary: "bg-indigo-100 text-indigo-800"
    };

    const statusLabels = {
        draft: "טיוטה",
        sent: "נשלח",
        approved: "אושר",
        rejected: "נדחה",
        converted: "הומר להזמנה",
        summary: "סיכום"
    };
    
    const statusIcons = {
        draft: Clock,
        sent: Send,
        approved: CheckCircle,
        rejected: AlertTriangle,
        converted: Layers,
        summary: BookOpen
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen text-center p-4">
                <AlertTriangle className="w-16 h-16 text-red-500 mb-4" />
                <h2 className="text-2xl font-bold mb-2">שגיאה בטעינת הנתונים</h2>
                <p className="text-gray-600 mb-4">{error}</p>
                <Button onClick={() => loadData()} className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4" />
                    נסה שוב
                </Button>
            </div>
        );
    }
    
    return (
        <div className="p-6 bg-gray-50/50 min-h-screen" dir="rtl">
            <div className="max-w-7xl mx-auto">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                    <div className="flex items-center gap-3">
                        <FileText className="w-8 h-8 text-indigo-600" />
                        <div className="text-right">
                            <h1 className="text-3xl font-bold text-gray-900">הצעות מחיר</h1>
                            <p className="text-gray-600">נהל את כל הצעות המחיר ללקוחות</p>
                        </div>
                    </div>
                     <div className="flex gap-2">
                        <Button
                            variant={viewMode === 'cards' ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setViewMode('cards')}
                        >
                            כרטיסים
                        </Button>
                        <Button
                            variant={viewMode === 'table' ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setViewMode('table')}
                        >
                            <TableIcon className="w-4 h-4 mr-2" />
                            טבלה
                        </Button>
                        <Link to={createPageUrl('QuoteForm')}>
                            <Button className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-xl transform hover:scale-105 transition-all duration-200 px-6 py-3 text-lg font-semibold">
                                <Plus className="w-4 h-4 mr-2" />
                                הצעה חדשה
                            </Button>
                        </Link>
                    </div>
                </div>

                <Card className="mb-6">
                    <CardContent className="pt-6">
                        <div className="flex flex-col sm:flex-row gap-4">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                                <Input
                                    placeholder="חיפוש לפי שם לקוח או מספר הצעה..."
                                    className="pl-10 text-right"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    dir="rtl"
                                />
                            </div>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-right"
                                dir="rtl"
                            >
                                <option value="all">כל הסטטוסים</option>
                                <option value="draft">טיוטה</option>
                                <option value="sent">נשלח</option>
                                <option value="approved">אושר</option>
                                <option value="rejected">נדחה</option>
                                <option value="converted">הומר להזמנה</option>
                            </select>
                            <select
                                value={agentFilter}
                                onChange={(e) => setAgentFilter(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-right"
                                dir="rtl"
                            >
                                <option value="all">כל הסוכנים</option>
                                {allAgents.map(agent => (
                                    <option key={agent.id} value={agent.username || agent.full_name}>
                                        {agent.full_name || agent.username}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </CardContent>
                </Card>

                {viewMode === 'table' ? (
                    <Card className="shadow-md border-0">
                        <CardContent className="p-0">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>מספר הצעה</TableHead>
                                        <TableHead>לקוח</TableHead>
                                        <TableHead>סוכן</TableHead>
                                        <TableHead>תאריכים</TableHead>
                                        <TableHead>סכום</TableHead>
                                        <TableHead>סטטוס</TableHead>
                                        <TableHead>פעולות</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredQuotes.map(quote => (
                                        <TableRow key={quote.id}>
                                            <TableCell className="font-medium">{quote.quote_number}</TableCell>
                                            <TableCell>{quote.client_name}</TableCell>
                                            <TableCell>{quote.assigned_agent}</TableCell>
                                            <TableCell>{safeFormat(quote.travel_dates?.check_in)} - {safeFormat(quote.travel_dates?.check_out)}</TableCell>
                                            <TableCell>฿{calculateQuoteTotalPrice(quote).toLocaleString()}</TableCell>
                                            <TableCell>
                                                 <Badge className={statusColors[quote.status] || statusColors.draft}>
                                                    {statusLabels[quote.status] || quote.status}
                                                 </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex gap-1">
                                                    <Link to={createPageUrl(`QuoteForm?id=${quote.id}`)}>
                                                        <Button variant="ghost" size="icon" title="ערוך"><Edit className="w-4 h-4" /></Button>
                                                    </Link>
                                                    <Button 
                                                        variant="ghost" 
                                                        size="icon" 
                                                        onClick={() => handleConvertToBooking(quote)}
                                                        disabled={quote.status === 'converted'}
                                                        title="המר להזמנה"
                                                    >
                                                        <Layers className="w-4 h-4" />
                                                    </Button>
                                                    <Button variant="ghost" size="icon" onClick={() => handleCreateAvailabilityCheck(quote)} title="בדיקת זמינות"><CalendarCheck className="w-4 h-4" /></Button>
                                                    <Button 
                                                        variant="ghost" 
                                                        size="icon" 
                                                        onClick={() => handleToggleShowTotalPrice(quote)} 
                                                        title={quote.show_total_price ? 'הסתר סה"כ' : 'הצג סה"כ ללקוח'}
                                                        className={quote.show_total_price ? 'text-green-600' : 'text-gray-400'}
                                                    >
                                                        <DollarSign className="w-4 h-4" />
                                                    </Button>
                                                    <Link to={createPageUrl(`QuotePublicView?id=${quote.id}`)} target="_blank">
                                                        <Button variant="ghost" size="icon" title="צפייה ציבורית"><Eye className="w-4 h-4" /></Button>
                                                    </Link>
                                                    <Button variant="ghost" size="icon" onClick={() => handleDeleteQuote(quote.id)} title="מחק"><Trash2 className="w-4 h-4 text-red-500" /></Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                        {filteredQuotes.length === 0 ? (
                             <Card className="col-span-full">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-right">
                                        <FileText className="w-5 h-5" />
                                        {searchTerm || statusFilter !== "all" ? "לא נמצאו הצעות מתאימות" : "אין הצעות מחיר עדיין"}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-gray-600 text-right">
                                        {searchTerm || statusFilter !== "all" ?
                                            "נסה לשנות את הפילטרים או את מילות החיפוש" :
                                            "כאשר תיצור הצעות מחיר חדשות, הן יופיעו כאן."
                                        }
                                    </p>
                                </CardContent>
                            </Card>
                        ) : (
                            filteredQuotes.map((quote) => {
                                const StatusIcon = statusIcons[quote.status] || Clock;
                                return (
                                <Card key={quote.id} className="flex flex-col justify-between hover:shadow-lg transition-shadow duration-300">
                                    <CardHeader>
                                        <div className="flex justify-between items-start">
                                            <div className="text-right flex-1">
                                                <CardTitle className="text-lg font-bold text-right">{quote.client_name}</CardTitle>
                                                <CardDescription className="text-right">
                                                    {quote.quote_number}
                                                </CardDescription>
                                            </div>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon">
                                                        <MoreHorizontal className="w-4 h-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="start">
                                                    <Link to={createPageUrl(`QuoteForm?id=${quote.id}`)}><DropdownMenuItem><Edit className="w-4 h-4 ml-2" /> ערוך</DropdownMenuItem></Link>
                                                    <DropdownMenuItem onClick={() => handleCreateAvailabilityCheck(quote)}><CalendarCheck className="w-4 h-4 ml-2" /> בדיקת זמינות</DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => handleToggleShowTotalPrice(quote)}>
                                                        <DollarSign className="w-4 h-4 ml-2" /> 
                                                        {quote.show_total_price ? 'הסתר סה"כ מהלקוח' : 'הצג סה"כ ללקוח'}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => handleDuplicateQuote(quote)}><Copy className="w-4 h-4 ml-2" /> שכפל</DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => handleDeleteQuote(quote.id)} className="text-red-600"><Trash2 className="w-4 h-4 ml-2" /> מחק</DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-2 text-right">
                                           <p className="text-sm text-gray-600">
                                               תאריכים: {safeFormat(quote.travel_dates?.check_in)} - {safeFormat(quote.travel_dates?.check_out)}
                                           </p>
                                           <p className="text-lg font-bold text-indigo-600">
                                               ฿{calculateQuoteTotalPrice(quote).toLocaleString()}
                                           </p>
                                            <Badge className={`${statusColors[quote.status] || statusColors.draft} flex-shrink-0 self-start`}>
                                                <StatusIcon className="w-3 h-3 ml-1" />
                                                {statusLabels[quote.status] || quote.status}
                                            </Badge>
                                        </div>
                                    </CardContent>
                                    <CardFooter className="flex-wrap gap-2">
                                        <Button 
                                            variant="default" 
                                            className="flex-1"
                                            onClick={() => handleConvertToBooking(quote)}
                                            disabled={quote.status === 'converted'}
                                        >
                                            <Layers className="w-4 h-4 ml-1" />
                                            {quote.status === 'converted' ? 'הומר להזמנה' : 'הפוך להזמנה'}
                                        </Button>
                                        <Link to={createPageUrl(`QuotePublicView?id=${quote.id}`)} className="flex-1" target="_blank">
                                            <Button variant="outline" className="w-full">
                                                צפייה
                                            </Button>
                                        </Link>
                                    </CardFooter>
                                </Card>
                            )})
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}