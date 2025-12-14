import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowRight, Save } from 'lucide-react';

export default function QuoteSummaryEditor({ quote, onSave, onCancel }) {
  const [summaryData, setSummaryData] = useState({
    client_name: quote?.client_name || '',
    client_email: quote?.client_email || '',
    client_phone: quote?.client_phone || '',
    number_of_guests: quote?.number_of_guests || 2,
    travel_dates: quote?.travel_dates || { check_in: '', check_out: '' },
    total_price: quote?.total_price || 0,
    notes: quote?.notes || '',
    destinations: quote?.destinations?.map(dest => ({
      ...dest,
      hotels: dest.hotels?.filter(h => h.is_selected) || [],
      attractions: dest.attractions || [],
      flights: dest.flights || []
    })) || []
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(summaryData);
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen" dir="rtl">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" onClick={onCancel} size="sm">
            <ArrowRight className="w-4 h-4" />
          </Button>
          <h1 className="text-2xl font-bold text-gray-900">יצירת סיכום הצעת מחיר</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>פרטי הלקוח</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="client_name">שם מלא</Label>
                <Input
                  id="client_name"
                  value={summaryData.client_name}
                  onChange={(e) => setSummaryData(prev => ({ ...prev, client_name: e.target.value }))}
                  required
                />
              </div>
              <div>
                <Label htmlFor="client_email">אימייל</Label>
                <Input
                  id="client_email"
                  type="email"
                  value={summaryData.client_email}
                  onChange={(e) => setSummaryData(prev => ({ ...prev, client_email: e.target.value }))}
                  required
                />
              </div>
              <div>
                <Label htmlFor="client_phone">טלפון</Label>
                <Input
                  id="client_phone"
                  value={summaryData.client_phone}
                  onChange={(e) => setSummaryData(prev => ({ ...prev, client_phone: e.target.value }))}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>סיכום הנסיעה</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="number_of_guests">מספר אורחים</Label>
                  <Input
                    id="number_of_guests"
                    type="number"
                    min="1"
                    value={summaryData.number_of_guests}
                    onChange={(e) => setSummaryData(prev => ({ ...prev, number_of_guests: parseInt(e.target.value) }))}
                  />
                </div>
                <div>
                  <Label htmlFor="check_in">צ'ק אין</Label>
                  <Input
                    id="check_in"
                    type="date"
                    value={summaryData.travel_dates?.check_in || ''}
                    onChange={(e) => setSummaryData(prev => ({ 
                      ...prev, 
                      travel_dates: { ...prev.travel_dates, check_in: e.target.value }
                    }))}
                  />
                </div>
                <div>
                  <Label htmlFor="check_out">צ'ק אאוט</Label>
                  <Input
                    id="check_out"
                    type="date"
                    value={summaryData.travel_dates?.check_out || ''}
                    onChange={(e) => setSummaryData(prev => ({ 
                      ...prev, 
                      travel_dates: { ...prev.travel_dates, check_out: e.target.value }
                    }))}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="total_price">מחיר כולל (฿)</Label>
                <Input
                  id="total_price"
                  type="number"
                  min="0"
                  value={summaryData.total_price}
                  onChange={(e) => setSummaryData(prev => ({ ...prev, total_price: parseFloat(e.target.value) || 0 }))}
                />
              </div>

              <div>
                <Label htmlFor="notes">הערות והנחיות</Label>
                <Textarea
                  id="notes"
                  rows={6}
                  value={summaryData.notes}
                  onChange={(e) => setSummaryData(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="הכנס הערות, הנחיות מיוחדות, או מידע נוסף ללקוח..."
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4">
            <Button type="button" variant="outline" onClick={onCancel}>
              ביטול
            </Button>
            <Button type="submit">
              <Save className="w-4 h-4 ml-2" />
              שמור סיכום
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}