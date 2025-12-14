
import React, { useState, useEffect } from 'react';
import { AvailabilityCheck } from '@/api/entities';
import { Hotel } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowRight, ArrowLeft, Save, Hotel as HotelIcon, Calendar, Users, CheckSquare, Clock, AlertCircle } from 'lucide-react';
import { format, parseISO, isValid } from 'date-fns';
import { he } from 'date-fns/locale';
import { useLanguage } from '../language/LanguageProvider';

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

export default function AvailabilityCheckDetails({ check, quote, onBack, onUpdate }) {
  const { t, isRTL } = useLanguage();
  const [editMode, setEditMode] = useState(false);
  const [checkData, setCheckData] = useState(check);
  const [results, setResults] = useState(check.results || []);
  const [hotels, setHotels] = useState([]);

  useEffect(() => {
    loadHotels();
  }, []);

  const loadHotels = async () => {
    try {
      const hotelsData = await Hotel.list();
      setHotels(hotelsData);
    } catch (error) {
      console.error("Error loading hotels:", error);
    }
  };

  const getHotelName = (hotelId) => {
    const hotel = hotels.find((h) => h.id === hotelId);
    return hotel ? hotel.name : `מלון ${hotelId}`;
  };

  const handleSave = async () => {
    try {
      await AvailabilityCheck.update(check.id, {
        ...checkData,
        results: results
      });
      setEditMode(false);
      onUpdate();
      alert(isRTL ? 'בדיקת הזמינות עודכנה בהצלחה' : 'Availability check updated successfully');
    } catch (error) {
      console.error("Error updating availability check:", error);
      alert(isRTL ? 'שגיאה בעדכון בדיקת הזמינות' : 'Error updating availability check');
    }
  };

  const handleResultChange = (hotelIndex, field, value) => {
    const newResults = [...results];
    if (!newResults[hotelIndex]) {
      newResults[hotelIndex] = {
        hotel_id: checkData.hotels_to_check[hotelIndex]?.hotel_id,
        hotel_name: getHotelName(checkData.hotels_to_check[hotelIndex]?.hotel_id),
        available: false,
        price: 0,
        notes: ''
      };
    }
    newResults[hotelIndex][field] = field === 'available' ? value === 'true' : value;
    setResults(newResults);
  };

  const StatusIcon = checkData.status === 'completed' ? CheckSquare :
  checkData.status === 'in_progress' ? Clock : AlertCircle;

  const BackIcon = isRTL ? ArrowRight : ArrowLeft;

  return (
    <div className={`p-8 bg-gray-50 min-h-screen ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="max-w-6xl mx-auto">
                <div className={`flex items-center justify-between mb-8 ${isRTL ? 'flex-row' : 'flex-row-reverse'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" onClick={onBack} size="icon">
                            <BackIcon className="w-5 h-5" />
                        </Button>
                        <div className={isRTL ? 'text-right' : 'text-left'}>
                            <h1 className="text-3xl font-bold text-gray-900">{isRTL ? 'בדיקת זמינות' : 'Availability Check'}</h1>
                            <p className="text-gray-600">{isRTL ? 'הצעה' : 'Quote'} #{quote.quote_number} - {quote.client_name}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        {editMode ?
            <div className="flex gap-2">
                                <Button variant="outline" onClick={() => setEditMode(false)}>
                                    {t('cancel')}
                                </Button>
                                <Button onClick={handleSave}>
                                    <Save className="w-4 h-4 mr-2" />
                                    {t('save')}
                                </Button>
                            </div> :

            <Button onClick={() => setEditMode(true)} className="bg-[#99ff85] text-primary-foreground px-4 py-2 text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-primary/90 h-10">
                                {isRTL ? 'עדכן תוצאות' : 'Update Results'}
                            </Button>
            }
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <StatusIcon className="w-5 h-5" />
                                    {isRTL ? 'פרטי הבדיקה' : 'Check Details'}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className={isRTL ? 'text-right' : 'text-left'}>
                                    <Label className="text-gray-500">{t('status')}</Label>
                                    {editMode ?
                  <Select
                    value={checkData.status}
                    onValueChange={(value) => setCheckData((prev) => ({ ...prev, status: value }))}>

                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="pending">{isRTL ? 'בהמתנה' : 'Pending'}</SelectItem>
                                                <SelectItem value="in_progress">{isRTL ? 'בביצוע' : 'In Progress'}</SelectItem>
                                                <SelectItem value="completed">{isRTL ? 'הושלם' : 'Completed'}</SelectItem>
                                                <SelectItem value="cancelled">{isRTL ? 'בוטל' : 'Cancelled'}</SelectItem>
                                            </SelectContent>
                                        </Select> :

                  <Badge className={statusStyles[checkData.status]}>
                                            {isRTL ? statusLabels[checkData.status] || checkData.status : checkData.status}
                                        </Badge>
                  }
                                </div>
                                
                                <div className={isRTL ? 'text-right' : 'text-left'}>
                                    <Label className="text-gray-500">{t('requestedBy')}</Label>
                                    <p className="font-medium">{checkData.requested_by}</p>
                                </div>

                                <div className={isRTL ? 'text-right' : 'text-left'}>
                                    <Label className="text-gray-500">{isRTL ? 'תאריך יצירה' : 'Created Date'}</Label>
                                    <p>{safeFormat(checkData.created_date, 'dd/MM/yyyy HH:mm')}</p>
                                </div>

                                <div className={isRTL ? 'text-right' : 'text-left'}>
                                    <Label className="text-gray-500">{t('dueDate')}</Label>
                                    <p>{safeFormat(checkData.due_date)}</p>
                                </div>

                                {editMode ?
                <div className={isRTL ? 'text-right' : 'text-left'}>
                                        <Label>{isRTL ? 'הערות' : 'Notes'}</Label>
                                        <Textarea
                    value={checkData.notes || ''}
                    onChange={(e) => setCheckData((prev) => ({ ...prev, notes: e.target.value }))}
                    rows={3}
                    dir={isRTL ? 'rtl' : 'ltr'} />

                                    </div> :
                checkData.notes &&
                <div className={isRTL ? 'text-right' : 'text-left'}>
                                        <Label className="text-gray-500">{isRTL ? 'הערות' : 'Notes'}</Label>
                                        <p className="text-sm bg-gray-100 p-2 rounded">{checkData.notes}</p>
                                    </div>
                }
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Users className="w-5 h-5" />
                                    {isRTL ? 'פרטי לקוח' : 'Client Details'}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className={`space-y-3 ${isRTL ? 'text-right' : 'text-left'}`}>
                                <div>
                                    <Label className="text-gray-500">{t('clientName')}</Label>
                                    <p className="font-medium">{quote.client_name}</p>
                                </div>
                                <div>
                                    <Label className="text-gray-500">{t('clientEmail')}</Label>
                                    <p>{quote.client_email}</p>
                                </div>
                                <div>
                                    <Label className="text-gray-500">{isRTL ? 'מספר אורחים' : 'Number of Guests'}</Label>
                                    <p>{quote.number_of_guests}</p>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="lg:col-span-2">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <HotelIcon className="w-5 h-5" />
                                    {isRTL ? 'מלונות לבדיקה ותוצאות זמינות' : 'Hotels to Check & Availability Results'}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('hotel')}</TableHead>
                                            <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('dates')}</TableHead>
                                            <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('roomType')}</TableHead>
                                            <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'זמינות' : 'Availability'}</TableHead>
                                            <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'מחיר' : 'Price'}</TableHead>
                                            <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'הערות' : 'Notes'}</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {(checkData.hotels_to_check || []).map((hotel, index) => {
                      const result = results[index] || {};
                      const hotelName = getHotelName(hotel.hotel_id);
                      return (
                        <TableRow key={index}>
                                                    <TableCell className={`font-medium ${isRTL ? 'text-right' : 'text-left'}`}>
                                                        <div>
                                                            <p className="font-bold">{hotelName}</p>
                                                            <p className="text-xs text-gray-500">{hotel.guests} {isRTL ? 'אורחים' : 'guests'}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                        <div className="text-sm">
                                                            <div className="flex items-center gap-1 mb-1">
                                                                <Calendar className="w-3 h-3" />
                                                                {safeFormat(hotel.check_in, 'dd/MM')}
                                                            </div>
                                                            <div className="text-gray-500">
                                                                {isRTL ? 'עד' : 'to'} {safeFormat(hotel.check_out, 'dd/MM')}
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={isRTL ? 'text-right' : 'text-left'}>{hotel.room_type}</TableCell>
                                                    <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                        {editMode ?
                            <Select
                              value={result.available?.toString() || 'false'}
                              onValueChange={(value) => handleResultChange(index, 'available', value)}>

                                                                <SelectTrigger className="w-24">
                                                                    <SelectValue />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    <SelectItem value="true">{isRTL ? 'זמין' : 'Available'}</SelectItem>
                                                                    <SelectItem value="false">{isRTL ? 'לא זמין' : 'Not Available'}</SelectItem>
                                                                </SelectContent>
                                                            </Select> :

                            <Badge className={result.available ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                                                                {result.available ? isRTL ? 'זמין' : 'Available' : isRTL ? 'לא זמין' : 'Not Available'}
                                                            </Badge>
                            }
                                                    </TableCell>
                                                    <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                        {editMode ?
                            <Input
                              type="number"
                              placeholder={isRTL ? "מחיר" : "Price"}
                              value={result.price || ''}
                              onChange={(e) => handleResultChange(index, 'price', e.target.value)}
                              className="w-20"
                              dir={isRTL ? 'rtl' : 'ltr'} /> :


                            result.price ? `฿${result.price.toLocaleString()}` : '-'
                            }
                                                    </TableCell>
                                                    <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                                        {editMode ?
                            <Textarea
                              placeholder={isRTL ? "הערות" : "Notes"}
                              value={result.notes || ''}
                              onChange={(e) => handleResultChange(index, 'notes', e.target.value)}
                              rows={2}
                              className="w-40"
                              dir={isRTL ? 'rtl' : 'ltr'} /> :


                            result.notes || '-'
                            }
                                                    </TableCell>
                                                </TableRow>);

                    })}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </div>);

}