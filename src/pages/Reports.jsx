export const isPublic = false;

import React, { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Booking } from '@/api/entities';
import { InternalUser } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ResponsiveContainer, PieChart, Pie, Cell, Legend, Tooltip } from 'recharts';
import { BarChart, TrendingUp, DollarSign, BedDouble, BadgePercent, Package, Filter } from 'lucide-react';
import { format, subDays, isWithinInterval, parseISO } from 'date-fns';
import { he, enUS } from 'date-fns/locale'; // Added enUS
import { useAuth } from '../components/auth/AuthProvider';
import { useLanguage } from '../components/language/LanguageProvider';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

export default function Reports() {
  const { user } = useAuth();
  const { t, isRTL, language } = useLanguage(); // Added language
  const dateLocale = language === 'he' ? he : enUS; // New line for date locale
  const [allBookings, setAllBookings] = useState([]);
  const [agents, setAgents] = useState([]);
  const [bookingChangeLogs, setBookingChangeLogs] = useState([]);
  const [paymentChangeLogs, setPaymentChangeLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [filters, setFilters] = useState({
    agent: 'all',
    startDate: format(subDays(new Date(), 30), 'yyyy-MM-dd'),
    endDate: format(new Date(), 'yyyy-MM-dd')
  });

  const [reportData, setReportData] = useState({
    totalBookings: 0,
    totalRevenue: 0,
    totalProfit: 0,
    totalNights: 0,
    profitMargin: 0,
    agentPerformance: [],
    hotelPerformance: [],
  });

  const generateReport = useCallback((dataToProcess, bookingLogs, paymentLogs, currentFilters, agentsList) => {
    if (!currentFilters.startDate || !currentFilters.endDate) {
        console.warn("generateReport called with invalid dates");
        return;
    }
    const totals = {
      totalBookings: 0,
      totalRevenue: 0,
      totalProfit: 0,
      totalNights: 0,
      profitMargin: 0,
    };
    const agentPerf = {};
    const hotelPerf = {};

    const filterStartDate = parseISO(currentFilters.startDate);
    const filterEndDate = parseISO(currentFilters.endDate);

    // חישוב השפעת שינויים מהלוגים (שינויים שבוצעו בתקופת הדוח)
    const agentChanges = {};
    
    bookingLogs.forEach((log) => {
      if (!log.change_timestamp) return;
      
      const logDate = parseISO(log.change_timestamp);
      const isWithinRange = isWithinInterval(logDate, {
        start: filterStartDate,
        end: new Date(filterEndDate.getFullYear(), filterEndDate.getMonth(), filterEndDate.getDate(), 23, 59, 59, 999)
      });
      
      if (!isWithinRange) return;
      
      const agentName = log.agent_name || 'Unassigned';
      // התאמה בין username (מהפילטר) ל-full_name (מהלוג)
      const matchingAgent = agentsList.find(a => a.full_name === agentName || a.username === agentName);
      const agentUsername = matchingAgent ? matchingAgent.username : agentName;
      const isAgentMatch = currentFilters.agent === 'all' || agentUsername === currentFilters.agent || agentName === currentFilters.agent;
      
      if (!isAgentMatch) return;
      
      // שימוש ב-username לצורך התאמה ל-agentPerf
      const keyForChanges = agentUsername;
      if (!agentChanges[keyForChanges]) {
        agentChanges[keyForChanges] = { revenue: 0, profit: 0, netCost: 0 };
      }
      
      // חישוב השפעת השינוי
      if (log.change_type === 'price_changed') {
        try {
          // נסה לנתח JSON תחילה (פורמט חדש)
          const oldValues = JSON.parse(log.old_value || '{}');
          const newValues = JSON.parse(log.new_value || '{}');
          
          const revenueDiff = (newValues.sale || 0) - (oldValues.sale || 0);
          const netDiff = (newValues.net || 0) - (oldValues.net || 0);
          const profitDiff = (newValues.profit || 0) - (oldValues.profit || 0);
          
          agentChanges[keyForChanges].revenue += revenueDiff;
          agentChanges[keyForChanges].netCost += netDiff;
          agentChanges[keyForChanges].profit += profitDiff;
        } catch (e) {
          // fallback לפורמט ישן (מספר פשוט)
          try {
            const oldSale = parseFloat(log.old_value) || 0;
            const newSale = log.total_sale_amount || 0;
            const revenueDiff = newSale - oldSale;
            
            const oldProfit = oldSale - (log.total_net_amount || 0);
            const newProfit = log.profit || 0;
            const profitDiff = newProfit - oldProfit;
            
            agentChanges[keyForChanges].revenue += revenueDiff;
            agentChanges[keyForChanges].profit += profitDiff;
          } catch (e2) {
            console.error('Error processing change log:', e2, log);
          }
        }
      } else if (log.change_type === 'cancelled') {
        // ביטול = קיזוז מלא של ההזמנה
        agentChanges[keyForChanges].revenue -= (log.total_sale_amount || 0);
        agentChanges[keyForChanges].profit -= (log.profit || 0);
        agentChanges[keyForChanges].netCost -= (log.total_net_amount || 0);
      }
    });
    
    paymentLogs.forEach((log) => {
      if (!log.change_timestamp) return;
      
      const logDate = parseISO(log.change_timestamp);
      const isWithinRange = isWithinInterval(logDate, {
        start: filterStartDate,
        end: new Date(filterEndDate.getFullYear(), filterEndDate.getMonth(), filterEndDate.getDate(), 23, 59, 59, 999)
      });
      
      if (!isWithinRange) return;
      
      const agentName = log.agent_name || 'Unassigned';
      const matchingAgent = agentsList.find(a => a.full_name === agentName || a.username === agentName);
      const agentUsername = matchingAgent ? matchingAgent.username : agentName;
      const isAgentMatch = currentFilters.agent === 'all' || agentUsername === currentFilters.agent || agentName === currentFilters.agent;
      
      if (!isAgentMatch) return;
      
      const keyForChanges = agentUsername;
      if (!agentChanges[keyForChanges]) {
        agentChanges[keyForChanges] = { revenue: 0, profit: 0, netCost: 0 };
      }
      
      // השפעת תשלומים (אם רלוונטי לחישוב רווח)
      if (log.change_type === 'amount_changed') {
        const oldAmount = parseFloat(log.old_value) || 0;
        const newAmount = log.amount || 0;
        const diff = newAmount - oldAmount;
        
        if (log.payment_type === 'incoming') {
          agentChanges[keyForChanges].revenue += diff;
        } else {
          agentChanges[keyForChanges].netCost += diff;
        }
      } else if (log.change_type === 'deleted') {
        if (log.payment_type === 'incoming') {
          agentChanges[keyForChanges].revenue -= (log.amount || 0);
        } else {
          agentChanges[keyForChanges].netCost -= (log.amount || 0);
        }
      }
    });

    dataToProcess.forEach((booking) => {
      if (!booking.created_date) {
        return;
      }
      
      const isCancelled = booking.booking_status === 'cancelled';

      let bookingDate;
      try {
        bookingDate = parseISO(booking.created_date);
      } catch (error) {
        console.error('Error parsing booking date:', booking.created_date, 'for booking:', booking.booking_number, error);
        return;
      }

      if (isNaN(bookingDate.getTime())) {
          console.error('Invalid booking date generated:', booking.created_date, 'for booking:', booking.booking_number);
          return;
      }

      const isWithinRange = isWithinInterval(bookingDate, {
        start: filterStartDate,
        end: new Date(filterEndDate.getFullYear(), filterEndDate.getMonth(), filterEndDate.getDate(), 23, 59, 59, 999) 
      });
      
      const isAgentMatch = currentFilters.agent === 'all' || booking.assigned_agent === currentFilters.agent;
      
      if (isWithinRange && isAgentMatch) {
        const revenue = isCancelled ? 0 : (booking.total_sale_amount || 0);
        const netCost = isCancelled ? 0 : (booking.total_net_amount || 0);
        const profit = revenue - netCost; // מחשב רווח רק להזמנות פעילות

        totals.totalBookings += 1; // סופר את כל ההזמנות, כולל מבוטלות
        totals.totalRevenue += revenue;
        totals.totalProfit += profit;
        
        if (booking.hotels_booked) {
            booking.hotels_booked.forEach((hotel) => {
                const nights = isCancelled ? 0 : ((hotel.nights || 0) * (hotel.number_of_rooms || 1));
                totals.totalNights += nights;

                const hotelName = hotel.hotel_name || 'Unspecified Hotel';
                if (!hotelPerf[hotelName]) {
                    hotelPerf[hotelName] = { name: hotelName, nights: 0, bookings: 0, revenue: 0 };
                }
                hotelPerf[hotelName].nights += nights;
                hotelPerf[hotelName].bookings += 1;
                hotelPerf[hotelName].revenue += isCancelled ? 0 : (hotel.sale_price || 0);
            });
        }

        const agentUsername = booking.assigned_agent || "Unassigned";
        const agentDetails = agentsList.find(a => a.username === agentUsername);
        const agentDisplayName = agentDetails ? agentDetails.full_name : agentUsername;
        
        if (!agentPerf[agentUsername]) {
          agentPerf[agentUsername] = { 
            name: agentDisplayName, 
            bookings: 0, 
            revenue: 0, 
            profit: 0, 
            nights: 0,
            netCost: 0 
          };
        }
        agentPerf[agentUsername].bookings += 1;
        agentPerf[agentUsername].revenue += revenue;
        agentPerf[agentUsername].profit += profit;
        agentPerf[agentUsername].netCost += netCost;
        agentPerf[agentUsername].nights += isCancelled ? 0 : (booking.hotels_booked?.reduce((sum, h) => sum + ((h.nights || 0) * (h.number_of_rooms || 1)), 0) || 0);
      }
    });

    // הוספת השפעת השינויים לסוכנים
    Object.keys(agentChanges).forEach(agentName => {
      if (!agentPerf[agentName]) {
        const agentDetails = agentsList.find(a => a.full_name === agentName || a.username === agentName);
        const displayName = agentDetails ? agentDetails.full_name : agentName;
        agentPerf[agentName] = {
          name: displayName,
          bookings: 0,
          revenue: 0,
          profit: 0,
          nights: 0,
          netCost: 0
        };
      }
      
      agentPerf[agentName].revenue += agentChanges[agentName].revenue;
      agentPerf[agentName].profit += agentChanges[agentName].profit;
      agentPerf[agentName].netCost += agentChanges[agentName].netCost;
      
      totals.totalRevenue += agentChanges[agentName].revenue;
      totals.totalProfit += agentChanges[agentName].profit;
    });
    
    // חישוב אחוז רווחיות נכון
    totals.profitMargin = totals.totalRevenue > 0 ? ((totals.totalProfit / totals.totalRevenue) * 100) : 0;
    
    const sortedHotelPerf = Object.values(hotelPerf).sort((a, b) => b.nights - a.nights);
    const sortedAgentPerf = Object.values(agentPerf).sort((a, b) => b.revenue - a.revenue);

    setReportData({
      ...totals,
      agentPerformance: sortedAgentPerf,
      hotelPerformance: sortedHotelPerf,
    });
  }, []);

  const loadInitialData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Fetching data sequentially to avoid rate limiting (429 errors)
      const bookingsData = await Booking.list('-created_date');
      const agentsData = await InternalUser.list();
      const bookingLogsData = await base44.entities.BookingChangeLog.list('-change_timestamp');
      const paymentLogsData = await base44.entities.PaymentChangeLog.list('-change_timestamp');

      setAllBookings(bookingsData);
      setBookingChangeLogs(bookingLogsData || []);
      setPaymentChangeLogs(paymentLogsData || []);
            
      // Corrected agent roles to filter for reports
      const filteredAgents = agentsData.filter(u => u.role === 'admin' || u.role === 'manager' || u.role === 'user');
      setAgents(filteredAgents);
      
      const endDate = new Date();
      const startDate = subDays(endDate, 30);
      const initialFilters = {
          agent: 'all',
          startDate: format(startDate, 'yyyy-MM-dd'),
          endDate: format(endDate, 'yyyy-MM-dd'),
      };
      setFilters(initialFilters);

      generateReport(bookingsData, bookingLogsData || [], paymentLogsData || [], initialFilters, filteredAgents);

    } catch (error) {
      console.error("Error loading initial data:", error);
    }
    setIsLoading(false);
  }, [generateReport]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);
  
  useEffect(() => {
    if (allBookings.length > 0) {
      generateReport(allBookings, bookingChangeLogs, paymentChangeLogs, filters, agents);
    }
  }, [filters, allBookings, bookingChangeLogs, paymentChangeLogs, agents, generateReport]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  if (isLoading && allBookings.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 bg-gradient-to-br from-gray-50 to-blue-50/30 min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto">
        <div className={`flex w-full mb-8 ${isRTL ? 'justify-end' : 'justify-start'}`}>
          <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
            {/* CORRECTED: Changed to rounded-full and green gradient */}
            <div className="bg-gradient-to-r from-green-500 to-emerald-600 p-3 rounded-full shadow-lg">
               <BarChart className="w-8 h-8 text-white" />
            </div>
            <div className={isRTL ? 'text-right' : 'text-left'}>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">{t('reportsAndPerformance')}</h1>
              <p className="text-gray-700 text-lg font-medium">{`${reportData.totalBookings} ${t('bookingsText')} • ${t('totalRevenue')}: ฿${reportData.totalRevenue.toLocaleString()}`}</p>
            </div>
          </div>
        </div>

        <Card className="mb-8 shadow-xl border-0 bg-gradient-to-br from-white to-gray-50">
          <CardHeader className={`bg-gradient-to-r from-gray-600 to-gray-800 text-white rounded-t-lg ${isRTL ? 'text-right' : 'text-left'}`}>
            <CardTitle className={`text-xl font-bold flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <Filter className="w-6 h-6" />
              <span>{t('advancedReportsFilter')}</span>
            </CardTitle>
            <p className={`text-gray-200 text-sm ${isRTL ? 'text-right' : 'text-left'}`}>{t('reportsFilterDescription')}</p>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 p-6">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-gray-700" style={{ textAlign: isRTL ? 'right' : 'left' }}>{t('agent')}</label>
              <Select value={filters.agent} onValueChange={(v) => handleFilterChange('agent', v)} dir={isRTL ? 'rtl' : 'ltr'}>
                <SelectTrigger className="border-2 border-gray-200 focus:border-blue-500" style={{ textAlign: isRTL ? 'right' : 'left' }}><SelectValue /></SelectTrigger>
                <SelectContent dir={isRTL ? 'rtl' : 'ltr'}>
                  <SelectItem value="all">{t('allAgents')}</SelectItem>
                  {agents.map(agent => <SelectItem key={agent.id} value={agent.username}>{agent.full_name || agent.username}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-gray-700" style={{ textAlign: isRTL ? 'right' : 'left' }}>{t('fromDate')}</label>
              <Input type="date" value={filters.startDate} onChange={(e) => handleFilterChange('startDate', e.target.value)} dir={isRTL ? 'rtl' : 'ltr'} className="border-2 border-gray-200 focus:border-blue-500" style={{ textAlign: isRTL ? 'right' : 'left' }} />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-gray-700" style={{ textAlign: isRTL ? 'right' : 'left' }}>{t('toDate')}</label>
              <Input type="date" value={filters.endDate} onChange={(e) => handleFilterChange('endDate', e.target.value)} dir={isRTL ? 'rtl' : 'ltr'} className="border-2 border-gray-200 focus:border-blue-500" style={{ textAlign: isRTL ? 'right' : 'left' }} />
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
          <StatCard 
            title={t('totalBookings')} 
            value={reportData.totalBookings.toLocaleString()} 
            icon={<Package className="h-6 w-6 text-purple-600"/>} 
            subtext={t('successfulBookingsSubtext')}
            colorClass="bg-gradient-to-br from-purple-50 to-pink-50" 
            gradientClass="bg-purple-100"
          />
          <StatCard 
            title={t('totalRevenue')} 
            value={`฿${reportData.totalRevenue.toLocaleString()}`} 
            icon={<TrendingUp className="h-6 w-6 text-green-600"/>} 
            subtext={t('totalRevenueSubtext')}
            colorClass="bg-gradient-to-br from-green-50 to-emerald-50" 
            gradientClass="bg-green-100"
          />
          <StatCard 
            title={t('totalProfit')} 
            value={`฿${reportData.totalProfit.toLocaleString()}`} 
            icon={<DollarSign className="h-6 w-6 text-blue-600"/>} 
            subtext={t('netProfitSubtext')}
            colorClass="bg-gradient-to-br from-blue-50 to-cyan-50" 
            gradientClass="bg-blue-100"
          />
          <StatCard 
            title={t('totalNights')} 
            value={reportData.totalNights.toLocaleString()} 
            icon={<BedDouble className="h-6 w-6 text-orange-600"/>} 
            subtext={t('hotelNightsSubtext')}
            colorClass="bg-gradient-to-br from-orange-50 to-yellow-50" 
            gradientClass="bg-orange-100"
          />
          <StatCard 
            title={t('profitMargin')} 
            value={`${reportData.profitMargin.toFixed(1)}%`} 
            icon={<BadgePercent className="w-6 h-6 text-red-600"/>} 
            subtext={t('profitPercentageSubtext')}
            colorClass="bg-gradient-to-br from-red-50 to-pink-50" 
            gradientClass="bg-red-100"
          />
        </div>
                
        <Tabs defaultValue="agents" className="w-full mb-8">
          <TabsList className="grid w-full grid-cols-3 bg-gradient-to-r from-gray-100 to-gray-200">
            <TabsTrigger value="agents" className="font-bold">{t('agentPerformanceTitle')}</TabsTrigger>
            <TabsTrigger value="hotels" className="font-bold">{t('hotelPerformanceTitle')}</TabsTrigger>
            <TabsTrigger value="details" className="font-bold">פירוט חודשי</TabsTrigger>
          </TabsList>
          <TabsContent value="agents">
            <Card className="shadow-xl border-0 bg-gradient-to-br from-white to-blue-50">
              <CardHeader className={`bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-t-lg ${isRTL ? 'text-right' : 'text-left'}`}>
                <CardTitle className={`text-xl font-bold flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <span>📊 {t('agentPerformanceTitle')}</span>
                </CardTitle>
                <p className={`text-blue-100 text-sm ${isRTL ? 'text-right' : 'text-left'}`}>{t('agentPerformanceDesc')}</p>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="text-center font-bold text-gray-800">#</TableHead>
                      <TableHead className="font-bold text-gray-800" style={{ textAlign: isRTL ? 'right' : 'left' }}>{t('agent')}</TableHead>
                      <TableHead className="text-center font-bold text-gray-800">{t('bookingsText')}</TableHead>
                      <TableHead className="text-center font-bold text-gray-800">{t('nightsText')}</TableHead>
                      <TableHead className="text-right font-bold text-gray-800">{t('salesText')}</TableHead>
                      <TableHead className="text-right font-bold text-gray-800">{t('profitText')}</TableHead>
                      <TableHead className="text-right font-bold text-gray-800">{t('profitabilityText')}</TableHead>
                      <TableHead className="text-right font-bold text-gray-800">{t('averageBookingText')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reportData.agentPerformance.map((agent, index) => (
                      <TableRow key={agent.name} className={`hover:bg-blue-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <TableCell className="text-center font-semibold">{index + 1}</TableCell>
                        <TableCell className="font-bold text-indigo-700" style={{ textAlign: isRTL ? 'right' : 'left' }}>🏆 {agent.name}</TableCell>
                        <TableCell className="text-center font-semibold">{agent.bookings}</TableCell>
                        <TableCell className="text-center font-semibold">{agent.nights}</TableCell>
                        <TableCell className="text-right font-bold text-green-700">฿{agent.revenue.toLocaleString()}</TableCell>
                        <TableCell className="text-right font-bold text-blue-700">฿{agent.profit.toLocaleString()}</TableCell>
                        <TableCell className="text-right font-bold text-purple-700">{agent.revenue > 0 ? ((agent.profit / agent.revenue) * 100).toFixed(1) : 0}%</TableCell>
                        <TableCell className="text-right font-semibold">฿{agent.bookings > 0 ? (agent.revenue / agent.bookings).toLocaleString(undefined, {maximumFractionDigits: 0}) : 0}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="hotels">
            <Card className="shadow-xl border-0 bg-gradient-to-br from-white to-green-50">
              <CardHeader className={`bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-t-lg ${isRTL ? 'text-right' : 'text-left'}`}>
                <CardTitle className={`text-xl font-bold flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <span>🏨 {t('hotelPerformanceTitle')}</span>
                </CardTitle>
                <p className={`text-green-100 text-sm ${isRTL ? 'text-right' : 'text-left'}`}>{t('hotelPerformanceDesc')}</p>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="text-center font-bold text-gray-800">#</TableHead>
                      <TableHead className="font-bold text-gray-800" style={{ textAlign: isRTL ? 'right' : 'left' }}>{t('hotel')}</TableHead>
                      <TableHead className="text-center font-bold text-gray-800">{t('nightsText')}</TableHead>
                      <TableHead className="text-center font-bold text-gray-800">{t('bookingsText')}</TableHead>
                      <TableHead className="text-right font-bold text-gray-800">{t('salesText')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reportData.hotelPerformance.map((hotel, index) => (
                      <TableRow key={hotel.name} className={`hover:bg-green-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                        <TableCell className="text-center font-semibold">{index + 1}</TableCell>
                        <TableCell className="font-bold text-green-700" style={{ textAlign: isRTL ? 'right' : 'left' }}>🏨 {hotel.name}</TableCell>
                        <TableCell className="text-center font-bold text-blue-700">{hotel.nights}</TableCell>
                        <TableCell className="text-center font-semibold">{hotel.bookings}</TableCell>
                        <TableCell className="text-right font-bold text-green-700">฿{hotel.revenue.toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="details">
            <MonthlyDetailsTab 
              bookings={allBookings}
              bookingChangeLogs={bookingChangeLogs}
              paymentChangeLogs={paymentChangeLogs}
              filters={filters}
              agents={agents}
              isRTL={isRTL}
              t={t}
            />
          </TabsContent>
        </Tabs>
                
        <Card className="mt-8 shadow-2xl border-0 bg-gradient-to-br from-white to-gray-50">
             <CardHeader className={`bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-t-lg ${isRTL ? 'text-right' : 'text-left'}`}>
                <CardTitle className={`text-xl font-bold flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <span>{t('chartsAndGraphsTitle')}</span>
                </CardTitle>
                <p className={`text-indigo-100 text-sm ${isRTL ? 'text-right' : 'text-left'}`}>{t('chartsAndGraphsDesc')}</p>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-8 p-6">
                <div>
                     <h3 className={`font-bold text-xl text-center mb-6 text-blue-800 ${isRTL ? 'text-right' : 'text-center'}`}>{t('salesByAgent')}</h3>
                     <ResponsiveContainer width="100%" height={350}>
                        <PieChart>
                            <Pie 
                              data={(() => {
                                const top10 = reportData.agentPerformance.slice(0, 10);
                                const others = reportData.agentPerformance.slice(10);
                                if (others.length > 0) {
                                  const othersSum = others.reduce((sum, agent) => ({
                                    revenue: sum.revenue + agent.revenue,
                                    profit: sum.profit + agent.profit,
                                    bookings: sum.bookings + agent.bookings
                                  }), { revenue: 0, profit: 0, bookings: 0 });
                                  return [...top10, { name: isRTL ? 'אחרים' : 'Others', ...othersSum }];
                                }
                                return top10;
                              })()} 
                              dataKey="revenue" 
                              nameKey="name" 
                              cx="50%" 
                              cy="50%" 
                              outerRadius={120}
                              innerRadius={40}
                              labelLine={false}
                              label={({ percent }) => percent > 0.03 ? `${(percent * 100).toFixed(0)}%` : ''}
                              labelStyle={{ fontSize: '14px', fontWeight: 'bold', fill: '#1f2937' }}
                            >
                                {(() => {
                                  const top10 = reportData.agentPerformance.slice(0, 10);
                                  const displayData = reportData.agentPerformance.length > 10 ? [...top10, {}] : top10;
                                  return displayData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />);
                                })()}
                            </Pie>
                            <Tooltip 
                              content={({ active, payload, label }) => {
                                if (active && payload && payload.length) {
                                  const data = payload[0].payload;
                                  const profitPercent = data.revenue > 0 ? ((data.profit / data.revenue) * 100).toFixed(1) : 0;
                                  return (
                                    <div className="bg-white p-4 border rounded-xl shadow-2xl border-gray-200" style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}>
                                      <p className="font-bold text-lg mb-3 text-blue-800">{`🏆 ${data.name}`}</p>
                                      <div className="space-y-2">
                                        <p className="text-blue-600 font-semibold">{`${t('salesText')}: ฿${data.revenue.toLocaleString()}`}</p>
                                        <p className="text-green-600 font-semibold">{`${t('profitText')}: ฿${data.profit.toLocaleString()}`}</p>
                                        <p className="text-purple-600 font-bold">{`${t('profitabilityText')}: ${profitPercent}%`}</p>
                                        <p className="text-gray-600">{`${t('bookingsText')}: ${data.bookings}`}</p>
                                      </div>
                                    </div>
                                  );
                                }
                                return null;
                              }}
                            />
                            <Legend 
                              formatter={(value) => <span className="text-gray-800 font-medium text-sm">{value}</span>}
                              layout="vertical"
                              align="right"
                              verticalAlign="middle"
                              iconType="square"
                              wrapperStyle={{ 
                                direction: 'ltr', 
                                paddingLeft: '20px',
                                maxHeight: '300px',
                                overflowY: 'auto'
                              }} 
                            />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
                <div>
                     <h3 className={`font-bold text-xl text-center mb-6 text-green-800 ${isRTL ? 'text-right' : 'text-center'}`}>{t('nightsDistributionByHotel')}</h3>
                     <ResponsiveContainer width="100%" height={350}>
                        <PieChart>
                            <Pie 
                              data={(() => {
                                const top10 = reportData.hotelPerformance.slice(0, 10);
                                const others = reportData.hotelPerformance.slice(10);
                                if (others.length > 0) {
                                  const othersSum = others.reduce((sum, hotel) => ({
                                    nights: sum.nights + hotel.nights,
                                    bookings: sum.bookings + hotel.bookings,
                                    revenue: sum.revenue + hotel.revenue
                                  }), { nights: 0, bookings: 0, revenue: 0 });
                                  return [...top10, { name: isRTL ? 'אחרים' : 'Others', ...othersSum }];
                                }
                                return top10;
                              })()} 
                              dataKey="nights" 
                              nameKey="name" 
                              cx="50%" 
                              cy="50%" 
                              outerRadius={120}
                              innerRadius={40}
                              labelLine={false}
                              label={({ percent }) => percent > 0.03 ? `${(percent * 100).toFixed(0)}%` : ''}
                              labelStyle={{ fontSize: '14px', fontWeight: 'bold', fill: '#1f2937' }}
                            >
                                 {(() => {
                                   const top10 = reportData.hotelPerformance.slice(0, 10);
                                   const displayData = reportData.hotelPerformance.length > 10 ? [...top10, {}] : top10;
                                   return displayData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />);
                                 })()}
                            </Pie>
                            <Tooltip 
                              content={({ active, payload, label }) => {
                                if (active && payload && payload.length) {
                                  const data = payload[0].payload;
                                  return (
                                    <div className="bg-white p-4 border rounded-xl shadow-2xl border-gray-200" style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}>
                                      <p className="font-bold text-lg mb-3 text-green-800">{`🏨 ${data.name}`}</p>
                                      <div className="space-y-2">
                                        <p className="text-blue-600 font-semibold">{`${t('nightsText')}: ${data.nights.toLocaleString()}`}</p>
                                        <p className="text-green-600 font-semibold">{`${t('bookingsText')}: ${data.bookings}`}</p>
                                        <p className="text-purple-600 font-semibold">{`${t('salesText')}: ฿${data.revenue.toLocaleString()}`}</p>
                                      </div>
                                    </div>
                                  );
                                }
                                return null;
                              }}
                            />
                            <Legend 
                              formatter={(value) => <span className="text-gray-800 font-medium text-sm">{value}</span>}
                              layout="vertical"
                              align="right"
                              verticalAlign="middle"
                              iconType="square"
                              wrapperStyle={{ 
                                direction: 'ltr', 
                                paddingLeft: '20px',
                                maxHeight: '300px',
                                overflowY: 'auto'
                              }} 
                            />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </CardContent>
        </Card>
      </div>
    </div>
  );
}

const StatCard = ({ title, value, icon, subtext, colorClass, gradientClass }) => {
    const { isRTL } = useLanguage();
    return (
        <Card className={`shadow-xl border-0 ${colorClass} hover:shadow-2xl transition-all duration-300`}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className={`text-sm font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{title}</CardTitle>
                <div className={`p-2 rounded-full ${gradientClass}`}>
                    {icon}
                </div>
            </CardHeader>
            <CardContent>
                <div className={`text-3xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{value}</div>
                {subtext && <p className={`text-xs font-medium mt-1 ${isRTL ? 'text-right' : 'text-left'}`}>{subtext}</p>}
            </CardContent>
        </Card>
    );
};

const MonthlyDetailsTab = ({ bookings, bookingChangeLogs, paymentChangeLogs, filters, agents, isRTL, t }) => {
  const filterStartDate = parseISO(filters.startDate);
  const filterEndDate = parseISO(filters.endDate);
  
  // סינון הזמנות שנוצרו בתקופה
  const bookingsInPeriod = bookings.filter(b => {
    if (!b.created_date) return false;
    const bookingDate = parseISO(b.created_date);
    const isWithinRange = isWithinInterval(bookingDate, {
      start: filterStartDate,
      end: new Date(filterEndDate.getFullYear(), filterEndDate.getMonth(), filterEndDate.getDate(), 23, 59, 59, 999)
    });
    const isAgentMatch = filters.agent === 'all' || b.assigned_agent === filters.agent;
    return isWithinRange && isAgentMatch;
  });

  // סינון לוגי שינויים בתקופה
  const changesInPeriod = bookingChangeLogs.filter(log => {
    if (!log.change_timestamp) return false;
    const logDate = parseISO(log.change_timestamp);
    const isWithinRange = isWithinInterval(logDate, {
      start: filterStartDate,
      end: new Date(filterEndDate.getFullYear(), filterEndDate.getMonth(), filterEndDate.getDate(), 23, 59, 59, 999)
    });
    
    const agentName = log.agent_name || 'Unassigned';
    const matchingAgent = agents.find(a => a.full_name === agentName || a.username === agentName);
    const agentUsername = matchingAgent ? matchingAgent.username : agentName;
    const isAgentMatch = filters.agent === 'all' || agentUsername === filters.agent || agentName === filters.agent;
    
    return isWithinRange && isAgentMatch && (log.change_type === 'price_changed' || log.change_type === 'cancelled');
  });

  // קיבוץ לפי סוכן
  const agentData = {};
  
  bookingsInPeriod.forEach(booking => {
    const agentUsername = booking.assigned_agent || 'Unassigned';
    if (!agentData[agentUsername]) {
      const agentDetails = agents.find(a => a.username === agentUsername);
      agentData[agentUsername] = {
        name: agentDetails ? agentDetails.full_name : agentUsername,
        newBookings: [],
        changes: []
      };
    }
    agentData[agentUsername].newBookings.push(booking);
  });

  changesInPeriod.forEach(log => {
    const agentName = log.agent_name || 'Unassigned';
    const matchingAgent = agents.find(a => a.full_name === agentName || a.username === agentName);
    const agentUsername = matchingAgent ? matchingAgent.username : agentName;
    
    if (!agentData[agentUsername]) {
      agentData[agentUsername] = {
        name: agentName,
        newBookings: [],
        changes: []
      };
    }
    agentData[agentUsername].changes.push(log);
  });

  const sortedAgents = Object.keys(agentData).sort((a, b) => {
    const aTotal = agentData[a].newBookings.reduce((sum, b) => sum + (b.total_sale_amount || 0), 0);
    const bTotal = agentData[b].newBookings.reduce((sum, b) => sum + (b.total_sale_amount || 0), 0);
    return bTotal - aTotal;
  });

  return (
    <div className="space-y-6">
      {sortedAgents.map(agentUsername => {
        const agent = agentData[agentUsername];
        const totalNewSales = agent.newBookings.reduce((sum, b) => sum + (b.total_sale_amount || 0), 0);
        const totalNewProfit = agent.newBookings.reduce((sum, b) => sum + ((b.total_sale_amount || 0) - (b.total_net_amount || 0)), 0);
        
        return (
          <Card key={agentUsername} className="shadow-lg border-0 bg-gradient-to-br from-white to-blue-50">
            <CardHeader className={`bg-gradient-to-r from-indigo-500 to-purple-600 text-white ${isRTL ? 'text-right' : 'text-left'}`}>
              <CardTitle className={`text-xl font-bold flex items-center gap-2 ${isRTL ? 'flex-row-reverse justify-end' : ''}`}>
                <span>🏆 {agent.name}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              {/* הזמנות חדשות */}
              {agent.newBookings.length > 0 && (
                <div>
                  <h3 className={`text-lg font-bold text-green-700 mb-3 ${isRTL ? 'text-right' : 'text-left'}`}>
                    ✨ הזמנות חדשות ({agent.newBookings.length})
                  </h3>
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-green-50">
                        <TableHead className={isRTL ? 'text-right' : 'text-left'}>מספר הזמנה</TableHead>
                        <TableHead className={isRTL ? 'text-right' : 'text-left'}>לקוח</TableHead>
                        <TableHead className={isRTL ? 'text-right' : 'text-left'}>תאריך</TableHead>
                        <TableHead className="text-right">מכירה</TableHead>
                        <TableHead className="text-right">עלות</TableHead>
                        <TableHead className="text-right">רווח</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {agent.newBookings.map(booking => {
                        const profit = (booking.total_sale_amount || 0) - (booking.total_net_amount || 0);
                        return (
                          <TableRow key={booking.id}>
                            <TableCell className={`font-bold ${isRTL ? 'text-right' : 'text-left'}`}>
                              #{booking.booking_sequence_number || booking.booking_number}
                            </TableCell>
                            <TableCell className={isRTL ? 'text-right' : 'text-left'}>{booking.client_name}</TableCell>
                            <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                              {format(parseISO(booking.created_date), 'dd/MM/yyyy')}
                            </TableCell>
                            <TableCell className="text-right text-green-700 font-bold">
                              ฿{(booking.total_sale_amount || 0).toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right">
                              ฿{(booking.total_net_amount || 0).toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right text-blue-700 font-bold">
                              ฿{profit.toLocaleString()}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      <TableRow className="bg-green-100 font-bold">
                        <TableCell colSpan="3" className={`${isRTL ? 'text-right' : 'text-left'}`}>
                          סה"כ הזמנות חדשות:
                        </TableCell>
                        <TableCell className="text-right text-green-700">
                          ฿{totalNewSales.toLocaleString()}
                        </TableCell>
                        <TableCell></TableCell>
                        <TableCell className="text-right text-blue-700">
                          ฿{totalNewProfit.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* שינויים */}
              {agent.changes.length > 0 && (
                <div>
                  <h3 className={`text-lg font-bold text-orange-700 mb-3 ${isRTL ? 'text-right' : 'text-left'}`}>
                    🔄 שינויים בהזמנות קיימות ({agent.changes.length})
                  </h3>
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-orange-50">
                        <TableHead className={isRTL ? 'text-right' : 'text-left'}>מספר הזמנה</TableHead>
                        <TableHead className={isRTL ? 'text-right' : 'text-left'}>תאריך שינוי</TableHead>
                        <TableHead className={isRTL ? 'text-right' : 'text-left'}>סוג שינוי</TableHead>
                        <TableHead className={isRTL ? 'text-right' : 'text-left'}>תיאור</TableHead>
                        <TableHead className="text-right">השפעה על רווח</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {agent.changes.map((log, idx) => {
                        let profitImpact = 0;
                        let description = log.description || '';
                        
                        if (log.change_type === 'price_changed') {
                          try {
                            const oldValues = JSON.parse(log.old_value || '{}');
                            const newValues = JSON.parse(log.new_value || '{}');
                            profitImpact = (newValues.profit || 0) - (oldValues.profit || 0);
                          } catch (e) {
                            // fallback
                            profitImpact = 0;
                          }
                        } else if (log.change_type === 'cancelled') {
                          profitImpact = -(log.profit || 0);
                        }
                        
                        return (
                          <TableRow key={idx}>
                            <TableCell className={`font-bold ${isRTL ? 'text-right' : 'text-left'}`}>
                              #{log.booking_sequence_number}
                            </TableCell>
                            <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                              {format(parseISO(log.change_timestamp), 'dd/MM/yyyy HH:mm')}
                            </TableCell>
                            <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                              <Badge variant={log.change_type === 'cancelled' ? 'destructive' : 'default'}>
                                {log.change_type === 'price_changed' ? 'שינוי מחיר' : 'ביטול'}
                              </Badge>
                            </TableCell>
                            <TableCell className={`text-sm ${isRTL ? 'text-right' : 'text-left'}`}>
                              {description}
                            </TableCell>
                            <TableCell className={`text-right font-bold ${profitImpact >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                              {profitImpact >= 0 ? '+' : ''}฿{profitImpact.toLocaleString()}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};