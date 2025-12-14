import React, { useEffect, useState, useCallback } from 'react';
import { Quote } from '@/api/entities';
import { Booking } from '@/api/entities';
import { Hotel } from '@/api/entities';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ResponsiveContainer, PieChart, Pie, Cell, Legend, Tooltip } from 'recharts';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Plus, BarChart2, CheckCircle, Package, TrendingUp, DollarSign, BedDouble, BadgePercent, AlertTriangle, RefreshCw, FileText, Calendar, Building2, Users } from 'lucide-react';
import { useAuth } from '../components/auth/AuthProvider';
import { useLanguage } from '../components/language/LanguageProvider';

export const isPublic = false;

// Re-using COLORS from Reports page
const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

export default function Dashboard() {
    const { user } = useAuth();
    const { t, isRTL } = useLanguage();
    const [stats, setStats] = useState({
        totalRevenue: 0,
        totalProfit: 0,
        totalBookings: 0,
        totalNights: 0,
    });
    const [agentPerformance, setAgentPerformance] = useState([]);
    const [hotelPerformance, setHotelPerformance] = useState([]);
    const [recentQuotes, setRecentQuotes] = useState([]);
    const [isLoading, setIsLoading] = useState(true); 
    const [error, setError] = useState(null);
    const [retryCount, setRetryCount] = useState(0);

    const loadDashboardData = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            // טעינת נתונים עם delay קטן בין הקריאות למניעת עומס
            const bookingsData = await Booking.list('-created_date', 100);
            await new Promise(resolve => setTimeout(resolve, 100));
            
            const hotelsData = await Hotel.list();
            await new Promise(resolve => setTimeout(resolve, 100));
            
            const quotesData = await Quote.list('-created_date', 5);
            
            const bookings = bookingsData || [];
            const hotels = hotelsData || [];
            setRecentQuotes(quotesData || []);

            const newStats = { totalRevenue: 0, totalProfit: 0, totalBookings: 0, totalNights: 0 };
            const agentPerf = {};
            const hotelPerf = {};

            bookings.forEach(booking => {
                const isCancelled = booking.booking_status === 'cancelled';
                
                newStats.totalBookings++; // סופר את כל ההזמנות, כולל מבוטלות

                const revenue = isCancelled ? 0 : (booking.total_sale_amount || 0);
                const netAmount = isCancelled ? 0 : (booking.total_net_amount || 0);
                const profit = revenue - netAmount; // מחשב רווח רק להזמנות פעילות

                newStats.totalRevenue += revenue;
                newStats.totalProfit += profit;

                const agentName = booking.assigned_agent || t('nA');
                if (!agentPerf[agentName]) {
                    agentPerf[agentName] = { name: agentName, revenue: 0, profit: 0, bookings: 0 };
                }
                agentPerf[agentName].bookings++;
                agentPerf[agentName].revenue += revenue;
                agentPerf[agentName].profit += profit;

                const uniqueHotelIdsInBooking = new Set();
                (booking.hotels_booked || []).forEach(bookedHotel => {
                    const hotelInfo = hotels.find(h => h.id === bookedHotel.hotel_id);
                    const hotelName = hotelInfo ? hotelInfo.name : t('unknownHotel');
                    
                    const hotelNights = isCancelled ? 0 : (bookedHotel.nights || 0);
                    const hotelRevenue = isCancelled ? 0 : (bookedHotel.sale_price || 0);

                    newStats.totalNights += hotelNights;
                    
                    if (!hotelPerf[hotelName]) {
                        hotelPerf[hotelName] = { name: hotelName, nights: 0, bookings: 0, revenue: 0 };
                    }
                    hotelPerf[hotelName].nights += hotelNights;
                    hotelPerf[hotelName].revenue += hotelRevenue;
                    uniqueHotelIdsInBooking.add(bookedHotel.hotel_id);
                });
                
                uniqueHotelIdsInBooking.forEach(hotelId => {
                    const hotelInfo = hotels.find(h => h.id === hotelId);
                    const hotelName = hotelInfo ? hotelInfo.name : t('unknownHotel');
                    if (hotelPerf[hotelName]) {
                       hotelPerf[hotelName].bookings++;
                    }
                });
            });
            
            setStats(newStats);
            setAgentPerformance(Object.values(agentPerf).sort((a, b) => b.revenue - a.revenue));
            setHotelPerformance(Object.values(hotelPerf).sort((a, b) => b.nights - a.nights));
            
            setRetryCount(0); // איפוס מונה הניסיונות בהצלחה

        } catch (err) {
            console.error("Error loading dashboard data:", err);
            
            if ((err.message && (err.message.includes('429') || err.message.includes('Rate limit exceeded'))) || (err.response && err.response.status === 429)) {
                setError("השרת עמוס מדי. נסה לרענן את העמוד בעוד מספר דקות.");
            } else if (err.message && err.message.includes('Network Error')) {
                setError("שגיאת רשת. בדוק את החיבור ונסה שוב.");
            } else {
                setError(t('dashboardError'));
            }
        } finally {
            setIsLoading(false);
        }
    }, [t]); 

    useEffect(() => {
        if (user) { 
            loadDashboardData();
        }
    }, [user, loadDashboardData]); 

    const handleRetry = () => {
      setRetryCount(0);
      loadDashboardData();
    };

    const profitMargin = stats.totalRevenue > 0 ? (stats.totalProfit / stats.totalRevenue) * 100 : 0;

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
                <h2 className="text-2xl font-bold mb-2">{t('dataErrorTitle')}</h2>
                <p className="text-gray-600 mb-4">{error}</p>
                <Button onClick={handleRetry} className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4" />
                    {t('tryAgain')}
                </Button>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-6 lg:p-8 bg-gradient-to-br from-gray-50 to-blue-50/30 min-h-screen">
            <div className="max-w-7xl mx-auto">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
                    <div className={isRTL ? 'text-right' : 'text-left'}>
                        <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                            {t('welcomeMessage', { name: user?.full_name?.split(' ')[0] || user?.username || t('agent') })}
                        </h1>
                        <p className="text-gray-700 mt-2 text-lg font-medium">{t('dashboardOverview')}</p>
                    </div>
                    <Link to={createPageUrl('Quotes')}>
                        <Button className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-xl transform hover:scale-105 transition-all duration-200 px-6 py-3 text-lg font-semibold">
                            <Plus className={`w-5 h-5 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                            {t('newQuote')}
                        </Button>
                    </Link>
                </div>

                {/* Enhanced Performance Statistics Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
                    <Card className="shadow-xl border-0 bg-gradient-to-br from-green-50 to-emerald-50 hover:shadow-2xl transition-all duration-300">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-bold text-green-700">{t('totalRevenue')}</CardTitle>
                            <div className="p-2 bg-green-100 rounded-full">
                                <DollarSign className="h-5 w-5 text-green-600" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-green-800">฿{stats.totalRevenue.toLocaleString()}</div>
                            <p className="text-xs text-green-600 font-medium mt-1">💰 {t('totalRevenueDescription')}</p>
                        </CardContent>
                    </Card>
                    
                    <Card className="shadow-xl border-0 bg-gradient-to-br from-blue-50 to-cyan-50 hover:shadow-2xl transition-all duration-300">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-bold text-blue-700">{t('totalProfit')}</CardTitle>
                            <div className="p-2 bg-blue-100 rounded-full">
                                <TrendingUp className="h-5 w-5 text-blue-600" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-blue-800">฿{stats.totalProfit.toLocaleString()}</div>
                            <p className="text-xs text-blue-600 font-medium mt-1">📈 {t('totalProfitDescription')}</p>
                        </CardContent>
                    </Card>
                    
                    <Card className="shadow-xl border-0 bg-gradient-to-br from-purple-50 to-pink-50 hover:shadow-2xl transition-all duration-300">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-bold text-purple-700">{t('totalBookings')}</CardTitle>
                            <div className="p-2 bg-purple-100 rounded-full">
                                <Package className="h-5 w-5 text-purple-600" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-purple-800">{stats.totalBookings}</div>
                            <p className="text-xs text-purple-600 font-medium mt-1">🎯 {t('totalBookingsDescription')}</p>
                        </CardContent>
                    </Card>
                    
                    <Card className="shadow-xl border-0 bg-gradient-to-br from-orange-50 to-red-50 hover:shadow-2xl transition-all duration-300">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-bold text-orange-700">{t('profitMargin')}</CardTitle>
                            <div className="p-2 bg-orange-100 rounded-full">
                                <BadgePercent className="h-5 w-5 text-orange-600" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold text-orange-800">{profitMargin.toFixed(1)}%</div>
                            <p className="text-xs text-orange-600 font-medium mt-1">⚡ {t('profitMarginDescription')}</p>
                        </CardContent>
                    </Card>
                </div>

                {/* Enhanced Performance Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
                     <Card className="shadow-2xl border-0 bg-gradient-to-br from-white to-blue-50">
                        <CardHeader className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-t-lg">
                            <CardTitle className={`text-xl font-bold flex items-center gap-2 ${isRTL ? 'justify-end flex-row-reverse' : 'justify-start'}`}>
                                <BarChart2 className="w-6 h-6" />
                                <span>{t('salesByAgentTitle')}</span>
                            </CardTitle>
                            <p className={`text-blue-100 text-sm ${isRTL ? 'text-right' : 'text-left'}`}>{t('agentPerformanceDescription')}</p>
                        </CardHeader>
                        <CardContent className="p-6">
                           <ResponsiveContainer width="100%" height={350}>
                                <PieChart>
                                    <Pie 
                                      data={(() => {
                                        const top10 = agentPerformance.slice(0, 10);
                                        const others = agentPerformance.slice(10);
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
                                          const top10 = agentPerformance.slice(0, 10);
                                          const displayData = agentPerformance.length > 10 ? [...top10, {}] : top10;
                                          return displayData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />);
                                        })()}
                                    </Pie>
                                    <Tooltip 
                                      content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                          const data = payload[0].payload;
                                          const profitPercent = data.revenue > 0 ? ((data.profit / data.revenue) * 100).toFixed(1) : 0;
                                          return (
                                            <div className="bg-white p-4 border rounded-xl shadow-2xl border-gray-200" style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}>
                                              <p className="font-bold text-lg mb-3 text-blue-800">{`🏆 ${data.name}`}</p>
                                              <div className="space-y-2">
                                                <p className="text-blue-600 font-semibold">{`💰 ${t('salesText')}: ฿${data.revenue.toLocaleString()}`}</p>
                                                <p className="text-green-600 font-semibold">{`📈 ${t('profitText')}: ฿${data.profit.toLocaleString()}`}</p>
                                                <p className="text-purple-600 font-bold">{`⚡ ${t('profitPercentText')}: ${profitPercent}%`}</p>
                                                <p className="text-gray-600">{`🎯 ${t('bookingsText')}: ${data.bookings}`}</p>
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
                        </CardContent>
                    </Card>
                    
                    <Card className="shadow-2xl border-0 bg-gradient-to-br from-white to-green-50">
                        <CardHeader className="bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-t-lg">
                            <CardTitle className={`text-xl font-bold flex items-center gap-2 ${isRTL ? 'justify-end flex-row-reverse' : 'justify-start'}`}>
                                <BedDouble className="w-6 h-6" />
                                <span>{t('nightsDistributionByHotel')}</span>
                            </CardTitle>
                            <p className={`text-green-100 text-sm ${isRTL ? 'text-right' : 'text-left'}`}>{t('hotelBookingsDistribution')}</p>
                        </CardHeader>
                        <CardContent className="p-6">
                            <ResponsiveContainer width="100%" height={350}>
                                <PieChart>
                                    <Pie 
                                      data={(() => {
                                        const top10 = hotelPerformance.slice(0, 10);
                                        const others = hotelPerformance.slice(10);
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
                                          const top10 = hotelPerformance.slice(0, 10);
                                          const displayData = hotelPerformance.length > 10 ? [...top10, {}] : top10;
                                          return displayData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />);
                                        })()}
                                    </Pie>
                                    <Tooltip
                                      content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                          const data = payload[0].payload;
                                          return (
                                            <div className="bg-white p-4 border rounded-xl shadow-2xl border-gray-200" style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}>
                                              <p className="font-bold text-lg mb-3 text-green-800">{`🏨 ${data.name}`}</p>
                                              <div className="space-y-2">
                                                <p className="text-blue-600 font-semibold">{`🛏️ ${t('nightsText')}: ${data.nights.toLocaleString()}`}</p>
                                                <p className="text-green-600 font-semibold">{`📋 ${t('bookingsText')}: ${data.bookings}`}</p>
                                                <p className="text-purple-600 font-semibold">{`💰 ${t('revenueText')}: ฿${data.revenue.toLocaleString()}`}</p>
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
                        </CardContent>
                    </Card>
                </div>
                
                {/* Enhanced Recent Quotes */}
                <Card className="mt-8 shadow-2xl border-0 bg-gradient-to-br from-white to-gray-50">
                  <CardHeader className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-t-lg">
                    <CardTitle className={`text-xl font-bold flex items-center gap-2 ${isRTL ? 'justify-end flex-row-reverse' : 'justify-start'}`}>
                        <FileText className="w-6 h-6" />
                        <span>{t('recentQuotes')}</span>
                    </CardTitle>
                    <p className={`text-indigo-100 text-sm ${isRTL ? 'text-right' : 'text-left'}`}>{t('recentQuotesDescription')}</p>
                  </CardHeader>
                  <CardContent className="p-6">
                    {recentQuotes.length > 0 ? (
                        <div className="space-y-4">
                            {recentQuotes.map((quote) => (
                                <Link to={createPageUrl('Quotes', quote.id)} key={quote.id} className="block">
                                    <div className="flex items-center justify-between p-4 bg-gradient-to-r from-gray-50 to-blue-50 rounded-xl hover:from-blue-100 hover:to-indigo-200 transition-all duration-300 border border-gray-200 hover:border-indigo-300 hover:shadow-lg">
                                        <div className="flex-1">
                                            <p className="font-bold text-lg text-indigo-700">{quote.client_name}</p>
                                            <p className="text-sm text-gray-600 font-medium">{t('quoteNumber')}: {quote.quote_number}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="font-bold text-2xl text-green-700">฿{quote.total_price?.toLocaleString()}</p>
                                            <Badge 
                                                variant={quote.status === 'approved' ? 'default' : 'secondary'} 
                                                className={`${quote.status === 'approved' ? 'bg-green-100 text-green-800 border-green-200' : 'bg-gray-100 text-gray-700'} font-semibold px-3 py-1`}
                                            >
                                                {t(quote.status)}
                                            </Badge>
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-8">
                            <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                            <p className="text-gray-500 text-lg">{t('noRecentQuotes')}</p>
                        </div>
                    )}
                  </CardContent>
                </Card>

                {/* Enhanced Quick Access */}
                <Card className="mt-8 shadow-2xl border-0 bg-gradient-to-br from-white to-gray-50">
                  <CardHeader className="bg-gradient-to-r from-gray-700 to-gray-900 text-white rounded-t-lg">
                    <CardTitle className={`text-xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{t('quickAccess')}</CardTitle>
                    <p className="text-gray-200 text-sm">{t('quickAccessDescription')}</p>
                  </CardHeader>
                  <CardContent className="p-6">
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                          <Link to={createPageUrl("Quotes")} className="group text-center p-6 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100 hover:from-blue-100 hover:to-indigo-200 transition-all duration-300 hover:shadow-lg hover:scale-105">
                              <FileText className="w-10 h-10 mx-auto mb-3 text-indigo-600 group-hover:text-indigo-700" />
                              <span className="font-bold text-gray-800">{t('quotes')}</span>
                          </Link>
                           <Link to={createPageUrl("Bookings")} className="group text-center p-6 rounded-xl bg-gradient-to-br from-green-50 to-emerald-100 hover:from-green-100 hover:to-emerald-200 transition-all duration-300 hover:shadow-lg hover:scale-105">
                              <Calendar className="w-10 h-10 mx-auto mb-3 text-emerald-600 group-hover:text-emerald-700" />
                              <span className="font-bold text-gray-800">{t('bookings')}</span>
                          </Link>
                          <Link to={createPageUrl("HotelManagement")} className="group text-center p-6 rounded-xl bg-gradient-to-br from-purple-50 to-pink-100 hover:from-purple-100 hover:to-pink-200 transition-all duration-300 hover:shadow-lg hover:scale-105">
                              <Building2 className="w-10 h-10 mx-auto mb-3 text-purple-600 group-hover:text-purple-700" />
                              <span className="font-bold text-gray-800">{t('hotels')}</span>
                          </Link>
                           <Link to={createPageUrl("UserManagement")} className="group text-center p-6 rounded-xl bg-gradient-to-br from-orange-50 to-red-100 hover:from-orange-100 hover:to-red-200 transition-all duration-300 hover:shadow-lg hover:scale-105">
                              <Users className="w-10 h-10 mx-auto mb-3 text-orange-600 group-hover:text-orange-700" />
                              <span className="font-bold text-gray-800">{t('users')}</span>
                          </Link>
                      </div>
                  </CardContent>
                </Card>
            </div>
        </div>
    );
}