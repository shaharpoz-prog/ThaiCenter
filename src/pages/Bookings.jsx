export const isPublic = false;

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, LayoutGrid, List, Search, Loader2, AlertTriangle, Building, User, Calendar as CalendarIcon, Tag, Filter, Eye, Edit, FileText, Printer, RefreshCw, Trash2, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format, isValid, parseISO } from 'date-fns';
import { he } from 'date-fns/locale';
import BookingForm from '../components/bookings/BookingForm';
import BookingDetails from '../components/bookings/BookingDetails';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { useAuth } from '../components/auth/AuthProvider';
import { useLanguage } from '../components/language/LanguageProvider';

const safeFormat = (dateInput, formatStr = 'dd/MM/yyyy', { fallback = 'לא הוגדר' } = {}) => {
  if (!dateInput) return fallback;
  try {
    const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
    if (!isValid(date)) return fallback;
    return format(date, formatStr, { locale: he });
  } catch (error) {
    console.warn(`Date formatting error for input: ${dateInput}`, error);
    return fallback;
  }
};

export default function Bookings() {
  const { user } = useAuth();
  const { t, isRTL } = useLanguage();
  const [bookings, setBookings] = useState([]);
  const [allAgents, setAllAgents] = useState([]);
  const [allHotels, setAllHotels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [editingBooking, setEditingBooking] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState({ bookingStatus: 'all', paymentStatus: 'all', agent: 'all' });
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState('cards');

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const bookingsData = await base44.entities.Booking.list();
      const agentsData = await base44.entities.InternalUser.list();
      const hotelsData = await base44.entities.Hotel.list();

      // Sort by created_date descending (newest first)
      const sortedBookings = (bookingsData || []).sort((a, b) => 
        new Date(b.created_date) - new Date(a.created_date)
      );

      // Backfill sequence numbers for existing bookings that don't have them
      let hasUpdates = false;
      for (const booking of sortedBookings) {
        if (!booking.booking_sequence_number) {
          hasUpdates = true;
          const sequenceNumber = await getNextBookingNumber();
          await base44.entities.Booking.update(booking.id, { 
            booking_sequence_number: sequenceNumber 
          });
          booking.booking_sequence_number = sequenceNumber;
        }
      }

      // Reload if we made updates
      if (hasUpdates) {
        const refreshedBookings = await base44.entities.Booking.list();
        const refreshedSorted = (refreshedBookings || []).sort((a, b) => 
          new Date(b.created_date) - new Date(a.created_date)
        );
        setBookings(refreshedSorted);
      } else {
        setBookings(sortedBookings);
      }

      setAllAgents(agentsData.filter(u => ['admin', 'manager', 'user'].includes(u.role)) || []);
      setAllHotels(hotelsData || []);
    } catch (err) {
      console.error("Error loading bookings data:", err);
      setError(t('errorLoadingData'));
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (user) {
      loadBookings();
    }
  }, [user, loadBookings]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const bookingId = urlParams.get('bookingId');
    
    if (bookingId && bookings.length > 0) {
      const booking = bookings.find(b => b.id === bookingId);
      if (booking) {
        setSelectedBooking(booking);
      }
    }
  }, [bookings]);

  const getNextBookingNumber = async () => {
    try {
        let numberRecordList = await base44.entities.BookingNumber.filter({ type: 'booking' });

        let currentRecord;
        if (numberRecordList.length === 0) {
            currentRecord = await base44.entities.BookingNumber.create({ type: 'booking', last_number: 99 });
        } else {
            currentRecord = numberRecordList[0];
        }

        const nextNumber = currentRecord.last_number + 1;
        await base44.entities.BookingNumber.update(currentRecord.id, { last_number: nextNumber });
        
        return nextNumber;
    } catch (error) {
        console.error('Error getting next booking number:', error);
        return Date.now();
    }
  };

  const handleCreateBooking = () => {
    setEditingBooking(null);
    setShowForm(true);
  };

  const handleEditBooking = (booking) => {
    setEditingBooking(booking);
    setShowForm(true);
  };

  const handleViewBooking = (booking) => {
    setSelectedBooking(booking);
  };

  const logBookingChange = async (bookingId, bookingNumber, bookingSeqNum, changeType, oldData, newData) => {
      try {
          const changes = [];

          if (changeType === 'created') {
              changes.push({
                  booking_id: bookingId,
                  booking_number: bookingNumber,
                  booking_sequence_number: bookingSeqNum,
                  change_timestamp: new Date().toISOString(),
                  agent_name: user?.full_name || user?.username || 'System',
                  change_type: 'created',
                  total_sale_amount: newData.total_sale_amount || 0,
                  total_net_amount: newData.total_net_amount || 0,
                  profit: (newData.total_sale_amount || 0) - (newData.total_net_amount || 0),
                  description: `הזמנה חדשה נוצרה`
              });
          } else {
              // Check for price changes
              if (oldData.total_sale_amount !== newData.total_sale_amount || oldData.total_net_amount !== newData.total_net_amount) {
                  const oldProfit = (oldData.total_sale_amount || 0) - (oldData.total_net_amount || 0);
                  const newProfit = (newData.total_sale_amount || 0) - (newData.total_net_amount || 0);

                  changes.push({
                      booking_id: bookingId,
                      booking_number: bookingNumber,
                      booking_sequence_number: bookingSeqNum,
                      change_timestamp: new Date().toISOString(),
                      agent_name: user?.full_name || user?.username || 'System',
                      change_type: 'price_changed',
                      field_changed: 'prices',
                      old_value: JSON.stringify({
                          sale: oldData.total_sale_amount || 0,
                          net: oldData.total_net_amount || 0,
                          profit: oldProfit
                      }),
                      new_value: JSON.stringify({
                          sale: newData.total_sale_amount || 0,
                          net: newData.total_net_amount || 0,
                          profit: newProfit
                      }),
                      total_sale_amount: newData.total_sale_amount || 0,
                      total_net_amount: newData.total_net_amount || 0,
                      profit: newProfit,
                      description: `שינוי במחיר: מכירה ${oldData.total_sale_amount || 0} → ${newData.total_sale_amount || 0}, עלות ${oldData.total_net_amount || 0} → ${newData.total_net_amount || 0}`
                  });
              }

              // Check for status changes
              if (oldData.booking_status !== newData.booking_status) {
                  changes.push({
                      booking_id: bookingId,
                      booking_number: bookingNumber,
                      booking_sequence_number: bookingSeqNum,
                      change_timestamp: new Date().toISOString(),
                      agent_name: user?.full_name || user?.username || 'System',
                      change_type: newData.booking_status === 'cancelled' ? 'cancelled' : 'status_changed',
                      field_changed: 'booking_status',
                      old_value: oldData.booking_status,
                      new_value: newData.booking_status,
                      total_sale_amount: newData.total_sale_amount || 0,
                      total_net_amount: newData.total_net_amount || 0,
                      profit: (newData.total_sale_amount || 0) - (newData.total_net_amount || 0),
                      description: `שינוי סטטוס: ${oldData.booking_status} → ${newData.booking_status}`
                  });
              }

              // Check for payment status changes
              if (oldData.payment_status !== newData.payment_status) {
                  changes.push({
                      booking_id: bookingId,
                      booking_number: bookingNumber,
                      booking_sequence_number: bookingSeqNum,
                      change_timestamp: new Date().toISOString(),
                      agent_name: user?.full_name || user?.username || 'System',
                      change_type: 'payment_status_changed',
                      field_changed: 'payment_status',
                      old_value: oldData.payment_status,
                      new_value: newData.payment_status,
                      total_sale_amount: newData.total_sale_amount || 0,
                      total_net_amount: newData.total_net_amount || 0,
                      profit: (newData.total_sale_amount || 0) - (newData.total_net_amount || 0),
                      description: `שינוי סטטוס תשלום: ${oldData.payment_status} → ${newData.payment_status}`
                  });
              }
          }

          // Save all changes
          for (const change of changes) {
              await base44.entities.BookingChangeLog.create(change);
          }
      } catch (error) {
          console.error("Error logging booking change:", error);
      }
  };

  const handleSaveBooking = async (bookingData) => {
      try {
          let bookingNumber;
          let sequenceNumber;

          if (editingBooking) {
              // Editing existing - keep existing numbers
              bookingNumber = editingBooking.booking_number;
              sequenceNumber = editingBooking.booking_sequence_number;
          } else {
              // New booking - get next sequence number
              sequenceNumber = await getNextBookingNumber();
              bookingNumber = `BK-${Date.now()}`; // Keep full number for reference
          }

          // Deep clone hotels to ensure extras and room_assignments are properly saved
          const hotelsToSave = (bookingData.hotels_booked || []).map(hotel => {
              const clonedHotel = JSON.parse(JSON.stringify(hotel));
              console.log(`=== SAVE BOOKING - Hotel ${clonedHotel.hotel_name} ===`);
              console.log('  extras:', clonedHotel.extras);
              console.log('  room_assignments:', clonedHotel.room_assignments);
              return clonedHotel;
          });
          
          console.log('=== SAVING BOOKING ===');
          console.log('hotels_booked to save:', JSON.stringify(hotelsToSave, null, 2));
          
          // Use the bookingData from the form directly - don't merge with editingBooking
          const dataToSave = {
              client_name: bookingData.client_name,
              client_email: bookingData.client_email,
              client_phone: bookingData.client_phone,
              travel_dates: bookingData.travel_dates,
              participants_list: JSON.parse(JSON.stringify(bookingData.participants_list || [])),
              hotels_booked: hotelsToSave,
              flights_booked: bookingData.flights_booked || [],
              attractions_booked: bookingData.attractions_booked || [],
              transfers_booked: bookingData.transfers_booked || [],
              vouchers: JSON.parse(JSON.stringify(bookingData.vouchers || [])),
              total_sale_amount: bookingData.total_sale_amount,
              total_net_amount: bookingData.total_net_amount,
              profit: bookingData.profit,
              payment_status: bookingData.payment_status,
              booking_status: bookingData.booking_status,
              internal_notes: bookingData.internal_notes,
              booking_number: bookingNumber,
              booking_sequence_number: sequenceNumber,
              assigned_agent: bookingData.assigned_agent || user?.username || user?.full_name
          };

          console.log('=== FINAL dataToSave ===');
          console.log('hotels_booked:', JSON.stringify(dataToSave.hotels_booked, null, 2));

          if (editingBooking) {
              await base44.entities.Booking.update(editingBooking.id, dataToSave);
              await logBookingChange(editingBooking.id, bookingNumber, sequenceNumber, 'modified', editingBooking, dataToSave);
              alert(t('bookingUpdatedSuccessfully'));
          } else {
              const newBooking = await base44.entities.Booking.create(dataToSave);
              await logBookingChange(newBooking.id, bookingNumber, sequenceNumber, 'created', {}, dataToSave);
              alert(t('bookingCreatedSuccessfully'));
          }

          setShowForm(false);
          setEditingBooking(null);
          loadBookings();
      } catch (error) {
          console.error("Error saving booking:", error);
          alert(t('errorSavingBooking'));
      }
  };

  const handlePrintVouchers = (booking) => {
    const voucherUrl = `${window.location.origin}${createPageUrl('VoucherPublicView')}?id=${booking.id}`;
    window.open(voucherUrl, '_blank');
  };

  const handleDeleteBooking = async (bookingId) => {
    if (window.confirm(t('confirmCancelBooking'))) {
      try {
        await base44.entities.Booking.update(bookingId, { booking_status: 'cancelled' });
        loadBookings();
        alert(t('bookingCancelledSuccessfully'));
      } catch (error) {
        console.error("Error cancelling booking:", error);
        alert(t('errorCancellingBooking'));
      }
    }
  };

  const getHotelName = useCallback((hotelId) => {
    const hotel = allHotels.find((h) => h.id === hotelId);
    return hotel?.name || t('unknownHotel');
  }, [allHotels, t]);

  const filteredBookings = useMemo(() => {
    return (bookings || []).filter((booking) => {
      const matchesSearch = booking.client_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        booking.booking_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (booking.vouchers && booking.vouchers.some(v => v.voucher_number?.toLowerCase().includes(searchTerm.toLowerCase()))) ||
        (getHotelName(booking.hotel_id)?.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesBookingStatus = filters.bookingStatus === "all" || booking.booking_status === filters.bookingStatus;
      const matchesPaymentStatus = filters.paymentStatus === "all" || booking.payment_status === filters.paymentStatus;
      const matchesAgent = filters.agent === "all" || 
        booking.assigned_agent?.toLowerCase() === filters.agent?.toLowerCase() || 
        allAgents.find(a => (a.username?.toLowerCase() || a.full_name?.toLowerCase()) === filters.agent?.toLowerCase())?.full_name?.toLowerCase() === booking.assigned_agent?.toLowerCase();

      return matchesSearch && matchesBookingStatus && matchesPaymentStatus && matchesAgent;
    });
  }, [bookings, searchTerm, filters, allAgents, getHotelName]);

  const statusColors = {
    active: "bg-teal-100 text-teal-800",
    completed: "bg-blue-100 text-blue-800",
    cancelled: "bg-red-100 text-red-800",
    modified: "bg-amber-100 text-amber-800"
  };

  const getStatusLabels = (t) => ({
    active: t('active'),
    completed: t('completed'),
    cancelled: t('cancelled'),
    modified: t('modified')
  });

  const getPaymentStatusLabels = (t) => ({
    paid: t('paid'),
    partial: t('partial'),
    pending: t('pending'),
    refunded: t('refunded')
  });

  const statusLabels = getStatusLabels(t);
  const paymentStatusLabels = getPaymentStatusLabels(t);

  const paymentStatusColors = {
    paid: "bg-green-100 text-green-800",
    partial: "bg-yellow-100 text-yellow-800",
    pending: "bg-stone-100 text-stone-800",
    refunded: "bg-rose-100 text-rose-800"
  };

  const statusIcons = {
    active: CheckCircle,
    completed: CheckCircle,
    cancelled: AlertCircle,
    modified: Clock
  };

  if (showForm) {
    return (
      <BookingForm
        booking={editingBooking}
        hotels={allHotels}
        onSave={handleSaveBooking}
        onCancel={() => { setShowForm(false); setEditingBooking(null); }}
        user={user}
      />
    );
  }

  if (selectedBooking) {
    return (
      <BookingDetails
        booking={selectedBooking}
        hotels={allHotels}
        onBack={() => setSelectedBooking(null)}
        onEdit={handleEditBooking}
        onPrintVouchers={handlePrintVouchers}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-12 w-12 animate-spin text-[var(--primary)]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-center p-4" dir={isRTL ? 'rtl' : 'ltr'}>
        <AlertTriangle className="w-16 h-16 text-red-500 mb-4" />
        <h2 className="text-2xl font-bold mb-2">{t('errorLoadingData')}</h2>
        <p className="text-gray-600 mb-4">{error}</p>
        <Button onClick={loadBookings} className="flex items-center gap-2">
          <RefreshCw className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
          {t('tryAgain')}
        </Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 bg-[var(--background)] min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto">
        <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 ${isRTL ? '' : 'sm:flex-row-reverse'}`}>
          <div className={`flex items-center gap-3 w-full sm:w-auto ${isRTL ? '' : 'flex-row-reverse'}`}>
            <CalendarIcon className="w-8 h-8 text-[var(--primary)] flex-shrink-0" />
            <div className={isRTL ? "text-right" : "text-left"}>
              <h1 className="text-3xl font-bold text-gray-900">{t('bookings')}</h1>
              <p className="text-gray-600">{t('bookingManagementSubtitle')}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant={viewMode === 'cards' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('cards')}
            >
              <LayoutGrid className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
              {t('cardsView')}
            </Button>
            <Button
              variant={viewMode === 'table' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setViewMode('table')}
            >
              <List className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
              {t('tableView')}
            </Button>
            <Button
              onClick={handleCreateBooking}
              className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-xl transform hover:scale-105 transition-all duration-200 px-4 py-2 font-semibold"
            >
              <Plus className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
              {t('newBooking')}
            </Button>
          </div>
        </div>

        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className={`absolute ${isRTL ? 'right-3' : 'left-3'} top-3 h-4 w-4 text-gray-400`} />
                <Input
                  placeholder={t('bookingSearchPlaceholder')}
                  className={`${isRTL ? 'pr-10 text-right' : 'pl-10 text-left'}`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Select
                value={filters.bookingStatus}
                onValueChange={(value) => setFilters(prev => ({ ...prev, bookingStatus: value }))}
              >
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder={t('filterByStatus')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allStatuses')}</SelectItem>
                  <SelectItem value="active">{t('active')}</SelectItem>
                  <SelectItem value="completed">{t('completed')}</SelectItem>
                  <SelectItem value="cancelled">{t('cancelled')}</SelectItem>
                  <SelectItem value="modified">{t('modified')}</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={filters.paymentStatus}
                onValueChange={(value) => setFilters(prev => ({ ...prev, paymentStatus: value }))}
              >
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder={t('filterByPaymentStatus')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allPaymentStatuses')}</SelectItem>
                  <SelectItem value="paid">{t('paid')}</SelectItem>
                  <SelectItem value="partial">{t('partial')}</SelectItem>
                  <SelectItem value="pending">{t('pending')}</SelectItem>
                  <SelectItem value="refunded">{t('refunded')}</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={filters.agent}
                onValueChange={(value) => setFilters(prev => ({ ...prev, agent: value }))}
              >
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder={t('filterByAgent')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('allAgents')}</SelectItem>
                  {allAgents.map(agent => (
                    <SelectItem key={agent.id} value={agent.username || agent.full_name}>
                      {agent.full_name || agent.username}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {viewMode === 'table' ? (
          <Card className="shadow-md border-0">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('bookingNumber')}</TableHead>
                    <TableHead>{t('client')}</TableHead>
                    <TableHead>{t('dates')}</TableHead>
                    <TableHead>{t('vouchers')}</TableHead>
                    <TableHead>{t('totalAmount')}</TableHead>
                    <TableHead>{t('status')}</TableHead>
                    <TableHead>{t('payment')}</TableHead>
                    <TableHead>{t('actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBookings.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan="8" className="text-center h-24">
                        {searchTerm || filters.bookingStatus !== "all" || filters.paymentStatus !== "all" || filters.agent !== "all" ?
                          t('noMatchingBookings') :
                          t('noBookingsYet')
                        }
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredBookings.map((booking) => {
                      const StatusIcon = statusIcons[booking.booking_status] || Clock;
                      return (
                        <TableRow key={booking.id} className="hover:bg-gray-50">
                          <TableCell className={`font-medium ${isRTL ? 'text-right' : 'text-left'}`}>
                            <div>
                              <p className="text-lg font-bold">#{booking.booking_sequence_number || booking.booking_number}</p>
                              <p className="text-xs text-gray-500">
                                {safeFormat(booking.created_date, 'dd/MM HH:mm', { fallback: t('undefined') })}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                            <div>
                              <p className="font-medium">{booking.client_name}</p>
                              <p className="text-xs text-gray-500">{booking.client_email}</p>
                            </div>
                          </TableCell>
                          <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                            <div className="text-sm">
                              {safeFormat(booking.travel_dates?.check_in, 'dd/MM/yyyy', { fallback: t('undefined') })} - {safeFormat(booking.travel_dates?.check_out, 'dd/MM/yyyy', { fallback: t('undefined') })}
                            </div>
                          </TableCell>
                          <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                            <div className="space-y-1">
                              {(booking.vouchers || []).slice(0, 2).map((voucher, index) => (
                                <Badge key={index} variant="outline" className="text-xs">
                                  {voucher.voucher_number}
                                </Badge>
                              ))}
                              {booking.vouchers?.length > 2 && (
                                <p className="text-xs text-gray-500">+{booking.vouchers.length - 2} {t('more')}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                            <p className="text-lg font-bold text-[var(--primary)]">
                              ฿{booking.total_sale_amount?.toLocaleString() || '0'}
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge className={`${statusColors[booking.booking_status] || statusColors.active} flex items-center`}>
                              <StatusIcon className={`w-3 h-3 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                              {statusLabels[booking.booking_status] || booking.booking_status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`${paymentStatusColors[booking.payment_status] || paymentStatusColors.pending}`}>
                              {paymentStatusLabels[booking.payment_status] || booking.payment_status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button variant="ghost" size="icon" onClick={() => handleViewBooking(booking)}>
                                <Eye className="w-4 h-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleEditBooking(booking)}>
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Link to={createPageUrl(`Vouchers?bookingId=${booking.id}`)}>
                                <Button variant="ghost" size="icon">
                                  <FileText className="w-4 h-4" />
                                </Button>
                              </Link>
                              <Button variant="ghost" size="icon" onClick={() => handlePrintVouchers(booking)}>
                                <Printer className="w-4 h-4" />
                              </Button>
                               <Button variant="ghost" size="icon" onClick={() => handleDeleteBooking(booking.id)} title={t('cancelBooking')}>
                                <Trash2 className="w-4 h-4 text-red-500" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredBookings.length === 0 ? (
              <Card className="col-span-full">
                <CardHeader>
                  <CardTitle className={`flex items-center gap-2 ${isRTL ? 'text-right' : 'text-left'}`}>
                    <CalendarIcon className="w-5 h-5" />
                    {searchTerm || filters.bookingStatus !== "all" || filters.paymentStatus !== "all" || filters.agent !== "all" ? t('noMatchingBookings') : t('noBookingsYet')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className={`text-gray-600 ${isRTL ? 'text-right' : 'text-left'}`}>
                    {searchTerm || filters.bookingStatus !== "all" || filters.paymentStatus !== "all" || filters.agent !== "all" ?
                      t('tryChangingFiltersOrSearchTerms') :
                      t('bookingsEmptyState')
                    }
                  </p>
                </CardContent>
              </Card>
            ) : (
              filteredBookings.map((booking) => {
                const StatusIcon = statusIcons[booking.booking_status] || Clock;
                return (
                  <Card key={booking.id} className="hover:shadow-lg transition-shadow duration-300">
                    <CardHeader>
                      <div className="flex justify-between items-start">
                        <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                          <CardTitle className="text-lg font-bold">{booking.client_name}</CardTitle>
                          <CardDescription className="text-base font-semibold text-gray-700">
                            #{booking.booking_sequence_number || booking.booking_number}
                          </CardDescription>
                        </div>
                        <div className={`flex flex-col items-end gap-2 shrink-0 ${isRTL ? 'mr-4' : 'ml-4'}`}>
                          <Badge className={`${statusColors[booking.booking_status] || statusColors.active} flex-shrink-0`}>
                            <StatusIcon className={`w-3 h-3 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                            {statusLabels[booking.booking_status] || booking.booking_status}
                          </Badge>
                          <Badge variant="outline" className={`${paymentStatusColors[booking.payment_status] || paymentStatusColors.pending}`}>
                            {paymentStatusLabels[booking.payment_status] || booking.payment_status}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className={`space-y-2 ${isRTL ? 'text-right' : 'text-left'}`}>
                        <p className="text-sm text-gray-600">
                          {t('dates')}: {safeFormat(booking.travel_dates?.check_in, 'dd/MM/yyyy', { fallback: t('undefined') })} - {safeFormat(booking.travel_dates?.check_out, 'dd/MM/yyyy', { fallback: t('undefined') })}
                        </p>
                        <p className="text-lg font-bold text-[var(--primary)]">
                          ฿{booking.total_sale_amount?.toLocaleString() || '0'}
                        </p>
                        {booking.hotels_booked?.length > 0 && (
                          <div className="text-sm text-gray-500">
                            <p>{booking.hotels_booked.length} {t('hotelsBooked')}</p>
                            <p className="truncate">{booking.hotels_booked[0].hotel_name}{booking.hotels_booked.length > 1 && ` +${booking.hotels_booked.length - 1} ${t('more')}`}</p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                    <CardFooter className="flex-wrap gap-2">
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => handleViewBooking(booking)}>
                        <Eye className={`w-4 h-4 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                        {t('details')}
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => handleEditBooking(booking)}>
                        <Edit className={`w-4 h-4 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                        {t('edit')}
                      </Button>
                      <Link to={createPageUrl(`Vouchers?bookingId=${booking.id}`)} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full">
                              <FileText className={`w-4 h-4 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                              {t('vouchers')}
                          </Button>
                      </Link>
                      <Button variant="ghost" size="icon" onClick={() => handleDeleteBooking(booking.id)} title={t('cancelBooking')}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}