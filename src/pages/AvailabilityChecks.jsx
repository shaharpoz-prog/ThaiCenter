export const isPublic = false;

import React, { useState, useEffect, useCallback } from "react";
import { AvailabilityCheck } from "@/api/entities";
import { Quote } from "@/api/entities"; // Re-adding Quote to preserve functionality, loaded sequentially
import { InternalUser } from '@/api/entities';
import { Hotel } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Plus, CheckSquare, Loader2, Eye, User, Calendar } from "lucide-react"; // Updated lucide imports
import { format, parseISO, isValid } from 'date-fns'; // Keep parseISO, isValid for safeFormat
import { he } from 'date-fns/locale';
import AvailabilityCheckDetails from "../components/availability/AvailabilityCheckDetails";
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

const statusStyles = {
    pending: 'bg-gray-100 text-gray-800',
    in_progress: 'bg-blue-100 text-blue-800',
    completed: 'bg-green-100 text-green-800',
    cancelled: 'bg-red-100 text-red-800'
};

const statusLabels = {
    pending: 'בהמתנה',
    in_progress: 'בביצוע',
    completed: 'הושלם',
    cancelled: 'בוטל'
};

const priorityStyles = {
    low: 'bg-green-100 text-green-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-orange-100 text-orange-800',
    urgent: 'bg-red-100 text-red-800'
};

const priorityLabels = {
    low: 'נמוך',
    medium: 'בינוני',
    high: 'גבוה',
    urgent: 'דחוף'
};

export default function AvailabilityChecks() {
    const { t, isRTL } = useLanguage();
    const [checks, setChecks] = useState([]);
    const [quotes, setQuotes] = useState([]); // Kept to preserve quote-related functionality
    const [users, setUsers] = useState([]); // New state for internal users
    const [hotels, setHotels] = useState([]); // New state for hotels
    const [isLoading, setIsLoading] = useState(true);
    const [selectedCheck, setSelectedCheck] = useState(null);
    const [isFormOpen, setIsFormOpen] = useState(false); // Renamed from showDetails
    const [agentFilter, setAgentFilter] = useState('all');

    const loadData = useCallback(async () => {
        setIsLoading(true);
        try {
            // Load data sequentially to avoid 429 errors
            const checksData = await AvailabilityCheck.list('-created_date');
            const quotesData = await Quote.list(); // Load quotes sequentially
            const usersData = await InternalUser.list();
            const hotelsData = await Hotel.list();

            setChecks(checksData || []);
            setQuotes(quotesData || []);
            setUsers(usersData || []);
            setHotels(hotelsData || []);
        } catch (error) {
            console.error("Error loading availability checks:", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleViewCheck = (check) => {
        setSelectedCheck(check);
        setIsFormOpen(true);
    };

    const getQuoteDetails = (quoteId) => {
        const quote = quotes.find(q => q.id === quoteId);
        return quote || {};
    };

    const updateCheckPriority = async (checkId, newPriority) => {
        try {
            await AvailabilityCheck.update(checkId, { priority: newPriority });
            await loadData();
        } catch (error) {
            console.error('Error updating priority:', error);
        }
    };

    const filteredChecks = checks.filter((check) => {
        if (agentFilter === 'all') return true;
        return check.requested_by === agentFilter;
    });

    if (isFormOpen && selectedCheck) {
        return (
            <AvailabilityCheckDetails
                check={selectedCheck}
                quote={getQuoteDetails(selectedCheck.quote_id)} // Still relies on getQuoteDetails
                onBack={() => setIsFormOpen(false)}
                onUpdate={loadData}
            />
        );
    }

    return (
        <div className={`p-8 bg-gray-50 min-h-screen ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="max-w-7xl mx-auto">
                <div className={`flex justify-between items-center mb-6 ${isRTL ? 'flex-row' : 'flex-row-reverse'}`}>
                    <div className={`flex items-center gap-3 ${isRTL ? 'text-right' : 'text-left'}`}>
                        <div className="bg-green-100 p-3 rounded-lg">
                            <CheckSquare className="w-8 h-8 text-green-600" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900">{t('availabilityChecks')}</h1>
                            <p className="text-gray-600">{isRTL ? 'מעקב ועדכון זמינות מלונות לפי הצעות מחיר' : 'Track and update hotel availability from quotes'}</p>
                        </div>
                    </div>
                    {/* Optionally add a button to create a new availability check if needed,
                        e.g., <Button onClick={() => setIsFormOpen(true)}><Plus className="h-4 w-4 mr-2" /> {t('newAvailabilityCheck')}</Button> */}
                </div>

                <Card className="shadow-md border-0 mb-6">
                    <CardHeader>
                        <CardTitle>{t('availabilityChecksList') || (isRTL ? 'רשימת בדיקות זמינות' : 'Availability Checks List')}</CardTitle>
                        <CardDescription>{isRTL ? 'כל בדיקות הזמינות הקיימות במערכת.' : 'All existing availability checks in the system.'}</CardDescription>
                        <div className="mt-4">
                            <Label>{isRTL ? 'סנן לפי סוכן' : 'Filter by Agent'}</Label>
                            <Select value={agentFilter} onValueChange={setAgentFilter}>
                                <SelectTrigger className="w-64">
                                    <SelectValue placeholder={isRTL ? "בחר סוכן" : "Select agent"} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">{isRTL ? 'כל הסוכנים' : 'All Agents'}</SelectItem>
                                    {users.map((user) => (
                                        <SelectItem key={user.id} value={user.username}>
                                            {user.full_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'הצעת מחיר' : 'Quote'}</TableHead>
                                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'לקוח' : 'Client'}</TableHead>
                                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('requestedBy')}</TableHead>
                                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('dates')}</TableHead>
                                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('numberOfHotels')}</TableHead>
                                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('priority')}</TableHead>
                                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('status')}</TableHead>
                                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('dueDate')}</TableHead>
                                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('actions')}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isLoading ? (
                                    <TableRow>
                                        <TableCell colSpan="9" className="text-center h-24">
                                            <div className="flex items-center justify-center">
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                {t('loading')}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : filteredChecks.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan="9" className="text-center h-24 text-gray-500">
                                            {isRTL ? "אין בדיקות זמינות עדיין" : "No availability checks yet"}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredChecks.map((check) => {
                                        const quote = getQuoteDetails(check.quote_id);
                                        const earliestCheckIn = check.hotels_to_check?.reduce((earliest, hotel) => {
                                            return !earliest || hotel.check_in < earliest ? hotel.check_in : earliest;
                                        }, null);
                                        const latestCheckOut = check.hotels_to_check?.reduce((latest, hotel) => {
                                            return !latest || hotel.check_out > latest ? hotel.check_out : latest;
                                        }, null);

                                        return (
                                            <TableRow key={check.id} className="hover:bg-gray-50">
                                                <TableCell className={`font-medium ${isRTL ? 'text-right' : 'text-left'}`}>
                                                    <div>
                                                        <p>{quote.quote_number || (isRTL ? 'לא זמין' : 'N/A')}</p>
                                                        <p className="text-xs text-gray-500">{isRTL ? 'נוצר:' : 'Created:'} {safeFormat(check.created_date, 'dd/MM HH:mm')}</p>
                                                    </div>
                                                </TableCell>
                                                <TableCell className={isRTL ? 'text-right' : 'text-left'}>{quote.client_name || (isRTL ? 'לא זמין' : 'N/A')}</TableCell>
                                                <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                    <div className="flex items-center gap-2">
                                                        <User className="w-4 h-4 text-gray-400" />
                                                        {check.requested_by}
                                                    </div>
                                                </TableCell>
                                                <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <Calendar className="w-4 h-4 text-gray-400" />
                                                        {earliestCheckIn && latestCheckOut
                                                            ? `${safeFormat(earliestCheckIn)} - ${safeFormat(latestCheckOut)}`
                                                            : (isRTL ? 'לא זמין' : 'N/A')
                                                        }
                                                    </div>
                                                </TableCell>
                                                <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                    <Badge variant="outline">
                                                        {check.hotels_to_check?.length || 0} {isRTL ? 'מלונות' : 'hotels'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                    <Select 
                                                        value={check.priority} 
                                                        onValueChange={(value) => updateCheckPriority(check.id, value)}
                                                    >
                                                        <SelectTrigger className="w-28 h-7 text-xs">
                                                            <SelectValue>
                                                                <Badge className={priorityStyles[check.priority] || priorityStyles.medium}>
                                                                    {isRTL ? (priorityLabels[check.priority] || check.priority) : check.priority}
                                                                </Badge>
                                                            </SelectValue>
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="low">{isRTL ? 'נמוך' : 'Low'}</SelectItem>
                                                            <SelectItem value="medium">{isRTL ? 'בינוני' : 'Medium'}</SelectItem>
                                                            <SelectItem value="high">{isRTL ? 'גבוה' : 'High'}</SelectItem>
                                                            <SelectItem value="urgent">{isRTL ? 'דחוף' : 'Urgent'}</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </TableCell>
                                                <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                    <Badge className={statusStyles[check.status] || statusStyles.pending}>
                                                        {isRTL ? (statusLabels[check.status] || check.status) : check.status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                    <div className="text-sm">
                                                        {check.due_date ? safeFormat(check.due_date) : (isRTL ? 'לא הוגדר' : 'Not set')}
                                                    </div>
                                                </TableCell>
                                                <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleViewCheck(check)}
                                                        title={t('viewDetails')}
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}