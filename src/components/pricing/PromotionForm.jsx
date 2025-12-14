import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowRight, Tag, Calendar as CalendarIcon, Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { HotelPricing } from '@/api/entities';

export default function PromotionForm({ hotels, onSave, onCancel }) {
    const [formData, setFormData] = useState({
        hotel_id: '',
        room_type: '',
        start_date: null,
        end_date: null,
        net_price_per_night: '',
        sale_price_per_night: '',
        notes: ''
    });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handlePriceChange = (field, value) => {
        const numValue = parseFloat(value) || 0;
        let newFormData = { ...formData, [field]: value };
        
        if (field === 'net_price_per_night') {
            newFormData.sale_price_per_night = (numValue + 1000).toString();
        } else if (field === 'sale_price_per_night') {
            newFormData.net_price_per_night = (numValue - 1000).toString();
        }
        
        setFormData(newFormData);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');

        const { hotel_id, room_type, start_date, end_date, net_price_per_night, sale_price_per_night, notes } = formData;

        if (!hotel_id || !room_type || !start_date || !end_date || !sale_price_per_night) {
            setError('אנא מלא את כל שדות החובה.');
            setIsLoading(false);
            return;
        }

        try {
            await HotelPricing.create({
                hotel_id,
                room_type,
                start_date: format(start_date, 'yyyy-MM-dd'),
                end_date: format(end_date, 'yyyy-MM-dd'),
                net_price_per_night: parseFloat(net_price_per_night),
                sale_price_per_night: parseFloat(sale_price_per_night),
                price_type: 'promotion',
                notes: notes || `מבצע ${room_type}`
            });
            onSave();
        } catch (err) {
            console.error("Error creating promotion:", err);
            setError('שגיאה ביצירת המבצע. נסה שוב.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="p-6 bg-gray-50 min-h-screen" dir="rtl">
            <div className="max-w-2xl mx-auto">
                <div className="flex items-center gap-4 mb-6">
                    <Button variant="ghost" onClick={onCancel} size="sm"><ArrowRight className="w-4 h-4" /></Button>
                    <h1 className="text-2xl font-bold text-gray-900">הוספת מבצע חדש</h1>
                </div>
                <form onSubmit={handleSubmit}>
                    <Card>
                        <CardHeader><CardTitle>פרטי המבצע</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <Label htmlFor="hotel_id">מלון *</Label>
                                <Select value={formData.hotel_id} onValueChange={val => setFormData(p => ({...p, hotel_id: val}))}><SelectTrigger><SelectValue placeholder="בחר מלון" /></SelectTrigger><SelectContent>{hotels.map(h => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}</SelectContent></Select>
                            </div>
                            <div>
                                <Label htmlFor="room_type">סוג חדר *</Label>
                                <Input id="room_type" value={formData.room_type} onChange={e => setFormData(p => ({...p, room_type: e.target.value}))} placeholder="למשל: Deluxe Room" />
                            </div>
                             <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label>תאריך התחלה *</Label>
                                    <Popover><PopoverTrigger asChild><Button variant="outline" className="w-full justify-start">{formData.start_date ? format(formData.start_date, 'dd/MM/yy') : 'בחר'}<CalendarIcon className="mr-auto h-4 w-4 opacity-50" /></Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={formData.start_date} onSelect={d => setFormData(p => ({...p, start_date: d}))} /></PopoverContent></Popover>
                                </div>
                                <div>
                                    <Label>תאריך סיום *</Label>
                                    <Popover><PopoverTrigger asChild><Button variant="outline" className="w-full justify-start">{formData.end_date ? format(formData.end_date, 'dd/MM/yy') : 'בחר'}<CalendarIcon className="mr-auto h-4 w-4 opacity-50" /></Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={formData.end_date} onSelect={d => setFormData(p => ({...p, end_date: d}))} /></PopoverContent></Popover>
                                </div>
                            </div>
                             <div className="grid grid-cols-2 gap-4">
                                 <div>
                                    <Label htmlFor="net_price">מחיר NET ללילה</Label>
                                    <Input id="net_price" type="number" value={formData.net_price_per_night} onChange={e => handlePriceChange('net_price_per_night', e.target.value)} />
                                 </div>
                                 <div>
                                    <Label htmlFor="sale_price">מחיר מכירה ללילה *</Label>
                                    <Input id="sale_price" type="number" value={formData.sale_price_per_night} onChange={e => handlePriceChange('sale_price_per_night', e.target.value)} />
                                 </div>
                            </div>
                            <div>
                                <Label htmlFor="notes">הערות</Label>
                                <Textarea id="notes" value={formData.notes} onChange={e => setFormData(p => ({...p, notes: e.target.value}))} placeholder="שם המבצע או פרטים נוספים" />
                            </div>
                             {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
                        </CardContent>
                    </Card>
                     <div className="flex justify-end gap-3 mt-6">
                        <Button type="button" variant="outline" onClick={onCancel}>ביטול</Button>
                        <Button type="submit" disabled={isLoading}>{isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Tag className="w-4 h-4 ml-2" />} שמור מבצע</Button>
                    </div>
                </form>
            </div>
        </div>
    );
}