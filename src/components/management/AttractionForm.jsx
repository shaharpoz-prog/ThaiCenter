
import React, { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowRight, Save, DollarSign } from "lucide-react";
import { AttractionPricing } from "@/api/entities"; // Assuming this path is correct

export default function AttractionForm({ attraction, destinations, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    name: attraction?.name || "",
    destination_id: attraction?.destination_id || "",
    description: attraction?.description || "",
    type: attraction?.type || "tour",
    price_adult: attraction?.price_adult || 0,
    price_child: attraction?.price_child || 0,
    duration: attraction?.duration || "",
    image_url: attraction?.image_url || ""
  });

  const [pricingRecords, setPricingRecords] = useState([]);
  const [isPricingLoading, setIsPricingLoading] = useState(false);

  const fetchPricing = useCallback(async () => {
    if (!attraction?.id) return;
    setIsPricingLoading(true);
    try {
      const records = await AttractionPricing.filter({ attraction_id: attraction.id });
      setPricingRecords(records);
    } catch (error) {
      console.error("Error fetching pricing records:", error);
    } finally {
      setIsPricingLoading(false);
    }
  }, [attraction?.id]);

  useEffect(() => {
    fetchPricing();
  }, [fetchPricing]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const dataToSave = {
      ...formData,
      price_adult: parseFloat(formData.price_adult),
      price_child: parseFloat(formData.price_child)
    };
    onSave(dataToSave);
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen" dir="rtl">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" onClick={onCancel} size="sm">
            <ArrowRight className="w-4 h-4" />
          </Button>
          <h1 className="text-2xl font-bold text-gray-900">
            {attraction ? "עריכת אטרקציה" : "אטרקציה חדשה"}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="shadow-sm border-0">
              <CardContent className="p-6 space-y-4">
                <div>
                  <Label htmlFor="name">שם האטרקציה *</Label>
                  <Input id="name" value={formData.name} onChange={(e) => handleInputChange('name', e.target.value)} required />
                </div>

                <div>
                  <Label htmlFor="destination_id">יעד *</Label>
                  <Select value={formData.destination_id} onValueChange={(value) => handleInputChange('destination_id', value)} required>
                    <SelectTrigger>
                      <SelectValue placeholder="בחר יעד" />
                    </SelectTrigger>
                    <SelectContent>
                      {destinations.map(dest => (
                        <SelectItem key={dest.id} value={dest.id}>{dest.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="type">סוג *</Label>
                    <Select value={formData.type} onValueChange={(value) => handleInputChange('type', value)} required>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="tour">טיול</SelectItem>
                        <SelectItem value="ticket">כרטיס</SelectItem>
                        <SelectItem value="activity">פעילות</SelectItem>
                        <SelectItem value="show">מופע</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="duration">משך (למשל: "4 שעות")</Label>
                    <Input id="duration" value={formData.duration} onChange={(e) => handleInputChange('duration', e.target.value)} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="price_adult">מחיר למבוגר</Label>
                    <Input id="price_adult" type="number" value={formData.price_adult} onChange={(e) => handleInputChange('price_adult', e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="price_child">מחיר לילד</Label>
                    <Input id="price_child" type="number" value={formData.price_child} onChange={(e) => handleInputChange('price_child', e.target.value)} />
                  </div>
                </div>

                <div>
                  <Label htmlFor="description">תיאור</Label>
                  <Textarea id="description" value={formData.description} onChange={(e) => handleInputChange('description', e.target.value)} rows={4} />
                </div>

                <div>
                  <Label htmlFor="image_url">כתובת URL לתמונה</Label>
                  <Input id="image_url" value={formData.image_url} onChange={(e) => handleInputChange('image_url', e.target.value)} />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="shadow-sm border-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-green-600" />
                  תמחור חוזים (AI)
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isPricingLoading ? (
                  <p>טוען תמחור...</p>
                ) : pricingRecords.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>משתתף</TableHead>
                        <TableHead>NET</TableHead>
                        <TableHead>SALE</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pricingRecords.map(p => (
                        <TableRow key={p.id}>
                          <TableCell className="capitalize">{p.participant_type}</TableCell>
                          <TableCell>฿{p.net_price?.toLocaleString()}</TableCell>
                          <TableCell className="text-green-600 font-semibold">฿{p.sale_price?.toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-gray-500">לא נמצא תמחור חוזים עבור אטרקציה זו.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-3 flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onCancel}>ביטול</Button>
            <Button type="submit">
              <Save className="w-4 h-4 ml-2" />
              שמור
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
