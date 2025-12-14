export const isPublic = true;

import React, { useState, useEffect } from 'react';
import { Booking } from '@/api/entities';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Loader2, Calendar, Users, Bed, AlertCircle, FileText, Baby, Moon, Clock, BedDouble } from 'lucide-react';
import { format, parseISO, isValid, differenceInDays } from 'date-fns';
import { enUS } from 'date-fns/locale';

const safeFormat = (date, formatStr = 'dd MMMM yyyy') => {
  if (!date) return 'N/A';
  try {
    const parsedDate = typeof date === 'string' ? parseISO(date) : new Date(date);
    return isValid(parsedDate) ? format(parsedDate, formatStr, { locale: enUS }) : 'Invalid Date';
  } catch {
    return 'N/A';
  }
};

const calculateNights = (checkIn, checkOut) => {
  if (!checkIn || !checkOut) return 0;
  try {
    const checkInDate = typeof checkIn === 'string' ? parseISO(checkIn) : new Date(checkIn);
    const checkOutDate = typeof checkOut === 'string' ? parseISO(checkOut) : new Date(checkOut);
    return isValid(checkInDate) && isValid(checkOutDate) ? differenceInDays(checkOutDate, checkInDate) : 0;
  } catch {
    return 0;
  }
};

const LOGO_URL = "https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68935222f9eb0c3b759d7080/646cc4f36_5aa646c7-38b6-40ff-9cf6-fec8c8405a4c.png";

// Primary color theme
const THEME = {
  primary: '#0D4740',
  secondary: '#E59500',
  accent: '#F7F5F2'
};

export default function VoucherPublicView() {
  const [booking, setBooking] = useState(null);
  const [voucherIndex, setVoucherIndex] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadVoucher = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const bookingId = urlParams.get('id');
      const voucherIdx = urlParams.get('voucherIndex');
      const voucherIndices = urlParams.get('voucherIndices');

      if (!bookingId) {
        setError('Booking ID not provided');
        setIsLoading(false);
        return;
      }

      try {
        const bookingData = await Booking.get(bookingId).catch(async () => {
          const allBookings = await Booking.list();
          return allBookings.find((b) => b.id === bookingId);
        });

        if (!bookingData) {
          throw new Error('Booking not found');
        }

        setBooking(bookingData);
        
        if (voucherIndices) {
          // Multiple vouchers selected
          const indices = voucherIndices.split(',').map(i => parseInt(i));
          setVoucherIndex(indices);
        } else if (voucherIdx !== null && voucherIdx !== undefined) {
          // Single voucher
          setVoucherIndex(parseInt(voucherIdx));
        }
      } catch (err) {
        console.error('Error loading voucher:', err);
        setError(`Error loading voucher: ${err.message}`);
      } finally {
        setIsLoading(false);
      }
    };

    loadVoucher();
  }, []);

  useEffect(() => {
    if (!isLoading && booking) {
      setTimeout(() => {
        window.print();
      }, 500);
    }
  }, [isLoading, booking]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-12 h-12 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="flex flex-col items-center justify-center h-screen text-center p-4">
        <div className="text-red-500 text-6xl mb-4">⚠️</div>
        <h2 className="text-2xl font-bold mb-2">Error</h2>
        <p className="text-gray-600">{error || 'Booking not found'}</p>
      </div>
    );
  }

  const vouchersToDisplay = voucherIndex !== null 
    ? (Array.isArray(voucherIndex) 
        ? voucherIndex.map(idx => booking.vouchers[idx]).filter(Boolean)
        : [booking.vouchers[voucherIndex]].filter(Boolean))
    : booking.vouchers || [];

  return (
    <div className="min-h-screen bg-white">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap');
        
        @page {
          size: A4 portrait;
          margin: 10mm 8mm;
        }
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body { 
          margin: 0; 
          padding: 0;
          print-color-adjust: exact;
          -webkit-print-color-adjust: exact;
        }
        
        @media print {
          body, html {
            height: 100%;
            width: 100%;
            margin: 0;
            padding: 0;
            background: white !important;
          }

          .print-page-break { 
            page-break-after: always;
            break-after: page;
          }
          
          .no-print { 
            display: none !important; 
          }
          
          .voucher-container {
            width: 100%;
            min-height: 100vh;
            page-break-inside: avoid;
            break-inside: avoid;
            page-break-after: always;
            break-after: page;
            display: flex;
            align-items: flex-start;
            justify-content: center;
            padding: 0;
            margin: 0;
            overflow: hidden;
            background: white !important;
          }

          .voucher-container:last-child {
            page-break-after: avoid;
            break-after: avoid;
          }

          .voucher-card {
            width: 100%;
            height: auto;
            max-width: 100%;
            margin: 0 auto;
            padding: 0;
          }
        }
        
        @media screen {
          .voucher-container {
            max-width: 210mm;
            margin: 0 auto;
            padding: 1rem;
          }
        }
      `}</style>

      {vouchersToDisplay.map((voucher, index) => {
        // Get extras and room_assignments - voucher service_details is the source of truth (edited via VoucherEditModal)
        let extras = voucher.service_details?.extras || {};
        let roomAssignments = voucher.service_details?.room_assignments || [];

        // If voucher doesn't have data, fallback to hotels_booked
        if (Object.keys(extras).length === 0 && voucher.type === 'hotel' && booking.hotels_booked?.length > 0) {
          const matchingHotel = booking.hotels_booked.find(h => h.hotel_name === voucher.service_name);
          if (matchingHotel?.extras) {
            extras = matchingHotel.extras;
          }
        }
        if (roomAssignments.length === 0 && voucher.type === 'hotel' && booking.hotels_booked?.length > 0) {
          const matchingHotel = booking.hotels_booked.find(h => h.hotel_name === voucher.service_name);
          if (matchingHotel?.room_assignments) {
            roomAssignments = matchingHotel.room_assignments;
          }
        }

        // Calculate actual nights from dates
        const actualNights = voucher.type === 'hotel' && voucher.service_details?.check_in && voucher.service_details?.check_out
          ? calculateNights(voucher.service_details.check_in, voucher.service_details.check_out)
          : (voucher.service_details?.nights || 0);

        console.log('=== VOUCHER DISPLAY ===');
        console.log('Voucher:', voucher.service_name);
        console.log('  extras:', extras);
        console.log('  roomAssignments:', roomAssignments);
        console.log('  actualNights:', actualNights);
        
        const hasExtras = extras.extra_bed_adult?.quantity > 0 || 
                         extras.extra_bed_child?.quantity > 0 || 
                         extras.child_sharing_bed?.quantity > 0 || 
                         extras.baby_crib?.enabled || 
                         extras.late_checkout?.enabled;

        return (
        <div key={index} className="voucher-container">
          <Card className="voucher-card shadow-2xl border-0 overflow-hidden bg-white" style={{ fontFamily: 'Poppins, sans-serif' }}>
            {/* Header with gradient background */}
            <CardHeader className="text-white p-8 text-center relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #0a9396 0%, #94d2bd 40%, #e9d8a6 100%)' }}>
              {/* Decorative pattern overlay */}
              <div className="absolute inset-0 opacity-20" style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.4'%3E%3Cpath d='M0 0h80v80H0V0zm20 20v40h40V20H20zm5 5h30v30H25V25z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`
              }}></div>
              
              <div className="relative z-10 flex flex-col items-center gap-4">
                <img 
                  src={LOGO_URL}
                  alt="Thai Center Logo" 
                  className="w-24 h-24 object-contain drop-shadow-xl"
                  onError={(e) => {
                    e.target.style.display = 'none';
                  }}
                />
                <div>
                  <h1 className="text-3xl font-bold tracking-widest drop-shadow-lg mb-3" style={{ color: '#ffffff', letterSpacing: '0.3em' }}>SERVICE VOUCHER</h1>
                  <div className="text-xl font-bold tracking-widest inline-block px-6 py-2 rounded" style={{ backgroundColor: '#e9d8a6', color: '#0a9396' }}>
                    {voucher.voucher_number}
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-2 space-y-1.5">
              {/* Hotel Name */}
              <div className="text-center py-2 border-b-2" style={{ borderColor: '#c9a961' }}>
                <h2 className="text-lg font-bold" style={{ color: '#1a1a1a' }}>{voucher.service_name}</h2>
              </div>

              {/* Flight Details */}
              {voucher.type === 'flight' && voucher.service_details && (
                <div className="grid grid-cols-3 gap-1.5 mb-2">
                  <div className="text-center p-1.5 rounded-lg shadow-sm border" style={{ backgroundColor: '#f0f9f7', borderColor: THEME.primary }}>
                    <div className="text-[10px] text-gray-600 font-medium">ROUTE</div>
                    <div className="text-xs font-bold" style={{ color: THEME.primary }}>
                      {voucher.service_details.route || 'N/A'}
                    </div>
                  </div>
                  <div className="text-center p-1.5 rounded-lg shadow-sm border" style={{ backgroundColor: '#fff8f0', borderColor: THEME.secondary }}>
                    <Calendar className="w-4 h-4 mx-auto" style={{ color: THEME.secondary }} />
                    <div className="text-[10px] text-gray-600 font-medium">DATE</div>
                    <div className="text-xs font-bold" style={{ color: THEME.secondary }}>
                      {safeFormat(voucher.service_details.date, 'dd MMM')}
                    </div>
                  </div>
                  <div className="text-center p-1.5 rounded-lg shadow-sm border" style={{ backgroundColor: '#f0f9f7', borderColor: THEME.primary }}>
                    <Users className="w-4 h-4 mx-auto" style={{ color: THEME.primary }} />
                    <div className="text-[10px] text-gray-600 font-medium">PASSENGERS</div>
                    <div className="text-xs font-bold" style={{ color: THEME.primary }}>
                      {(voucher.service_details.passengers?.adults || 0) + (voucher.service_details.passengers?.children || 0) + (voucher.service_details.passengers?.infants || 0)}
                    </div>
                  </div>
                </div>
              )}

              {/* Attraction Details */}
              {voucher.type === 'attraction' && voucher.service_details && (
                <div className="grid grid-cols-2 gap-1.5 mb-2">
                  <div className="text-center p-1.5 rounded-lg shadow-sm border" style={{ backgroundColor: '#f0f9f7', borderColor: THEME.primary }}>
                    <Calendar className="w-4 h-4 mx-auto" style={{ color: THEME.primary }} />
                    <div className="text-[10px] text-gray-600 font-medium">DATE</div>
                    <div className="text-xs font-bold" style={{ color: THEME.primary }}>
                      {safeFormat(voucher.service_details.date, 'dd MMM')}
                    </div>
                  </div>
                  <div className="text-center p-1.5 rounded-lg shadow-sm border" style={{ backgroundColor: '#fff8f0', borderColor: THEME.secondary }}>
                    <Users className="w-4 h-4 mx-auto" style={{ color: THEME.secondary }} />
                    <div className="text-[10px] text-gray-600 font-medium">PARTICIPANTS</div>
                    <div className="text-xs font-bold" style={{ color: THEME.secondary }}>
                      {(voucher.service_details.participants?.adults || 0) + (voucher.service_details.participants?.children || 0) + (voucher.service_details.participants?.infants || 0)}
                    </div>
                  </div>
                </div>
              )}

              {/* Transfer Details */}
              {voucher.type === 'transfer' && voucher.service_details && (
                <div className="grid grid-cols-2 gap-1.5 mb-2">
                  <div className="text-center p-1.5 rounded-lg shadow-sm border" style={{ backgroundColor: '#f0f9f7', borderColor: THEME.primary }}>
                    <div className="text-[10px] text-gray-600 font-medium">VEHICLE</div>
                    <div className="text-xs font-bold" style={{ color: THEME.primary }}>
                      {voucher.service_details.vehicle_type || 'N/A'}
                    </div>
                  </div>
                  <div className="text-center p-1.5 rounded-lg shadow-sm border" style={{ backgroundColor: '#fff8f0', borderColor: THEME.secondary }}>
                    <Calendar className="w-4 h-4 mx-auto" style={{ color: THEME.secondary }} />
                    <div className="text-[10px] text-gray-600 font-medium">DATE</div>
                    <div className="text-xs font-bold" style={{ color: THEME.secondary }}>
                      {safeFormat(voucher.service_details.date, 'dd MMM')}
                    </div>
                  </div>
                </div>
              )}

              {/* Stay Details - Gold & Cream boxes */}
              {voucher.type === 'hotel' && voucher.service_details && (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <div className="text-center p-3 rounded-lg shadow-md" style={{ backgroundColor: '#c9a961', color: 'white' }}>
                      <Moon className="w-5 h-5 mx-auto mb-0.5" />
                      <div className="text-xs font-semibold uppercase tracking-wider mb-0.5">NIGHTS</div>
                      <div className="text-xl font-bold">{actualNights}</div>
                    </div>

                    <div className="text-center p-3 rounded-lg shadow-md" style={{ backgroundColor: '#c9a961', color: 'white' }}>
                      <Bed className="w-5 h-5 mx-auto mb-0.5" />
                      <div className="text-xs font-semibold uppercase tracking-wider mb-0.5">ROOMS</div>
                      <div className="text-sm font-bold">{voucher.service_details.rooms}x {voucher.service_details.room_type || 'Standard Room'}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <div className="text-center p-3 rounded-lg shadow-md" style={{ backgroundColor: '#f5f5dc', color: '#1a1a1a' }}>
                      <Calendar className="w-4 h-4 mx-auto mb-0.5" style={{ color: '#c9a961' }} />
                      <div className="text-xs font-semibold uppercase tracking-wider mb-0.5">CHECK-OUT</div>
                      <div className="text-base font-bold">{safeFormat(voucher.service_details.check_out, 'dd MMM')}</div>
                    </div>

                    <div className="text-center p-3 rounded-lg shadow-md" style={{ backgroundColor: '#f5f5dc', color: '#1a1a1a' }}>
                      <Calendar className="w-4 h-4 mx-auto mb-0.5" style={{ color: '#c9a961' }} />
                      <div className="text-xs font-semibold uppercase tracking-wider mb-0.5">CHECK-IN</div>
                      <div className="text-base font-bold">{safeFormat(voucher.service_details.check_in, 'dd MMM')}</div>
                    </div>
                  </div>
                </>
              )}

              {/* Extras Section - Compact */}
              {hasExtras && (
                <div className="p-2 rounded-lg border" style={{ backgroundColor: '#fffbf0', borderColor: THEME.secondary }}>
                  <h3 className="text-xs font-bold text-center mb-1.5" style={{ color: THEME.primary }}>Additional Services</h3>
                  <div className="flex flex-wrap gap-1.5 justify-center">
                    {extras.extra_bed_adult?.quantity > 0 && (
                      <div className="flex items-center gap-1 bg-white px-2 py-1 rounded border text-[10px]" style={{ borderColor: THEME.primary }}>
                        <BedDouble className="w-3 h-3" style={{ color: THEME.primary }} />
                        <span className="font-medium">Extra Bed Adult × {extras.extra_bed_adult.quantity}</span>
                      </div>
                    )}
                    {extras.extra_bed_child?.quantity > 0 && (
                      <div className="flex items-center gap-1 bg-white px-2 py-1 rounded border text-[10px]" style={{ borderColor: THEME.primary }}>
                        <Bed className="w-3 h-3" style={{ color: THEME.primary }} />
                        <span className="font-medium">Extra Bed Child × {extras.extra_bed_child.quantity}</span>
                      </div>
                    )}
                    {extras.child_sharing_bed?.quantity > 0 && (
                      <div className="flex items-center gap-1 bg-white px-2 py-1 rounded border text-[10px]" style={{ borderColor: THEME.primary }}>
                        <Users className="w-3 h-3" style={{ color: THEME.primary }} />
                        <span className="font-medium">Child Share Bed × {extras.child_sharing_bed.quantity}</span>
                      </div>
                    )}
                    {extras.baby_crib?.enabled && (
                      <div className="flex items-center gap-1 bg-white px-2 py-1 rounded border text-[10px]" style={{ borderColor: THEME.primary }}>
                        <Baby className="w-3 h-3" style={{ color: THEME.primary }} />
                        <span className="font-medium">Baby Crib</span>
                      </div>
                    )}
                    {extras.late_checkout?.enabled && (
                      <div className="flex items-center gap-1 bg-white px-2 py-1 rounded border text-[10px]" style={{ borderColor: THEME.secondary }}>
                        <Clock className="w-3 h-3" style={{ color: THEME.secondary }} />
                        <span className="font-medium">Late Check-Out</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Room Assignments - Gold box */}
              {roomAssignments && roomAssignments.length > 0 && roomAssignments.some(r => r.guests && r.guests.length > 0) ? (
                <div className="p-3 rounded-lg shadow-md" style={{ backgroundColor: '#c9a961', color: 'white' }}>
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Bed className="w-4 h-4" />
                    <h3 className="text-xs font-bold uppercase tracking-wider">Room Assignments</h3>
                  </div>
                  <div className="space-y-1.5">
                    {roomAssignments
                      .filter(r => r.guests && r.guests.length > 0)
                      .sort((a, b) => (a.room_number || 0) - (b.room_number || 0))
                      .map((room, roomIdx) => (
                      <div key={roomIdx} className="bg-white/20 backdrop-blur-sm p-2 rounded border border-white/30 flex items-center gap-2" dir="ltr">
                        <span className="text-xs font-bold" style={{ color: '#fff8e1' }}>Room {room.room_number}:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {room.guests?.map((guest, guestIdx) => (
                            <span key={guestIdx} className="text-sm font-bold bg-white/30 px-2 py-0.5 rounded">
                              {guest.title} {guest.full_name}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : booking.participants_list && booking.participants_list.length > 0 && (
                <div className="p-3 rounded-lg shadow-md" style={{ backgroundColor: '#c9a961', color: 'white' }}>
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Users className="w-4 h-4" />
                    <h3 className="text-xs font-bold uppercase tracking-wider">Guest List</h3>
                  </div>
                  <div className="flex flex-wrap gap-1.5 justify-center">
                    {booking.participants_list.map((participant, idx) => (
                      <span key={idx} className="bg-white/30 px-2 py-0.5 rounded text-xs font-medium">
                        {participant.title} {participant.full_name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Special Requests - Compact */}
              {voucher.special_requests && (
                <div className="p-2 rounded-lg border" style={{ backgroundColor: '#fffbf0', borderColor: THEME.secondary }}>
                  <div className="flex items-center justify-center gap-1 mb-1" dir="ltr">
                    <h3 className="text-sm font-bold" style={{ color: THEME.primary }}>Special Requests</h3>
                    <AlertCircle className="w-4 h-4" style={{ color: THEME.secondary }} />
                  </div>
                  <p className="text-gray-700 text-sm text-center whitespace-pre-wrap leading-snug">{voucher.special_requests}</p>
                </div>
              )}

              {/* Footer with QR and info */}
              <div className="mt-2 p-4 rounded-lg relative overflow-hidden" style={{ background: 'linear-gradient(135deg, #0a9396 0%, #94d2bd 40%, #e9d8a6 100%)' }}>
                {/* Decorative pattern overlay */}
                <div className="absolute inset-0 opacity-10" style={{
                  backgroundImage: `url("data:image/svg+xml,%3Csvg width='80' height='80' viewBox='0 0 80 80' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.4'%3E%3Cpath d='M0 0h80v80H0V0zm20 20v40h40V20H20zm5 5h30v30H25V25z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`
                }}></div>
                
                <div className="relative z-10 grid grid-cols-3 gap-3 items-center" dir="ltr">
                  {/* Left: Booking info */}
                  <div className="text-white">
                    <div className="mb-1.5">
                      <div className="text-xs font-bold mb-0.5">Booking: #{booking.booking_sequence_number || booking.booking_number}</div>
                    </div>
                    <div className="text-[10px]">
                      <div className="flex items-center gap-1 mb-0.5">
                        <span>⚠️</span>
                        <span className="font-bold">Important:</span>
                      </div>
                      <div className="text-[10px]">Present voucher upon arrival</div>
                      <div className="text-[10px]">• Valid for specified dates only</div>
                    </div>
                  </div>
                  
                  {/* Center: QR Code */}
                  <div className="flex flex-col items-center justify-center">
                    <div className="bg-white p-2 rounded-lg shadow-lg">
                      <img 
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(window.location.origin + '/VoucherPublicView?id=' + booking.id + '&voucherIndex=' + index)}`}
                        alt="QR Code"
                        className="w-24 h-24"
                      />
                    </div>
                    <div className="text-[10px] font-semibold mt-1 text-white">Quick Check-In</div>
                  </div>
                  
                  {/* Right: Contact info */}
                  <div className="text-right text-white">
                    <div className="text-xs font-bold mb-1.5">Thai Center - Your Trusted Travel Partner</div>
                    <div className="text-[10px] space-y-0.5">
                      <div>📧 Reservation@thai-center.com</div>
                      <div>📞 +66 96 679 8249</div>
                      <div>📍 Unit 87/138 Modern Town, 18th floor,<br/>Sukhumvit 63 (Ekkamai 3), Khlong Tan Nuea,<br/>Watthana, Bangkok 10110</div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      );
      })}
    </div>
  );
}