import React, { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowRight, Save, Upload, Trash2, Loader2, DollarSign, X } from "lucide-react";
import { UploadFile } from "@/api/integrations";
import { HotelPricing } from "@/api/entities";
import { format, isValid } from "date-fns";
import { he } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";

// Helper function for safe date formatting
const safeFormat = (dateInput) => {
    if (!dateInput) return 'N/A';
    const date = new Date(dateInput);
    if (!isValid(date)) return 'N/A';
    return format(date, 'dd/MM/yy', { locale: he });
};

export default function HotelForm({ hotel, destinations, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    name: hotel?.name || "",
    destination_id: hotel?.destination_id || "",
    star_rating: hotel?.star_rating || 3,
    description: hotel?.description || "",
    amenities: hotel?.amenities?.join(', ') || "",
    location: hotel?.location || "",
    image_urls: hotel?.image_urls || [],
    contact_info: hotel?.contact_info || { phone: '', email: '', website: '', reservations_email: '' },
    room_types: hotel?.room_types || []
  });
  const [initialRoomTypes] = useState(hotel?.room_types || []);
  const [isUploading, setIsUploading] = useState(false);
  const [pricingRecords, setPricingRecords] = useState([]);
  const [isPricingLoading, setIsPricingLoading] = useState(false);
  const [newRoomType, setNewRoomType] = useState("");

  // Function to fetch hotel pricing records (wrapped in useCallback)
  const fetchPricing = useCallback(async () => {
      if (!hotel?.id) return; // Only fetch if hotel ID is available
      setIsPricingLoading(true);
      try {
          const records = await HotelPricing.filter({ hotel_id: hotel.id });
          records.sort((a,b) => new Date(a.start_date) - new Date(b.start_date));
          setPricingRecords(records);
      } catch (error) {
          console.error("Error fetching pricing records:", error);
          setPricingRecords([]); // Clear records on error
      } finally {
          setIsPricingLoading(false);
      }
  }, [hotel?.id]); // Dependency on hotel.id

  // Effect to fetch pricing records when hotel ID is available
  useEffect(() => {
    fetchPricing();
  }, [fetchPricing]); // Dependency on fetchPricing

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };
  
  const handleContactChange = (field, value) => {
    setFormData(prev => ({
        ...prev,
        contact_info: {
            ...prev.contact_info,
            [field]: value
        }
    }));
  };

  const handleImageUpload = async (event) => {
      const files = event.target.files;
      if (!files) return;
      setIsUploading(true);
      try {
          const uploadedUrls = await Promise.all(
              Array.from(files).map(async (file) => {
                  const result = await UploadFile({ file });
                  return result.file_url;
              })
          );
          setFormData(prev => ({
              ...prev,
              image_urls: [...prev.image_urls, ...uploadedUrls]
          }));
      } catch (error) {
          console.error("Error uploading images:", error);
          alert("שגיאה בהעלאת התמונות.");
      }
      setIsUploading(false);
  };

  const handleDeleteImage = (urlToRemove) => {
      setFormData(prev => ({
          ...prev,
          image_urls: prev.image_urls.filter(url => url !== urlToRemove)
      }));
  };

  const handleAddNewRoomType = () => {
    if (newRoomType && !formData.room_types.includes(newRoomType.trim())) {
        setFormData(prev => ({
            ...prev,
            room_types: [...prev.room_types, newRoomType.trim()]
        }));
        setNewRoomType("");
    }
  };

  const handleDeleteRoomType = (roomNameToDelete) => {
    setFormData(prev => ({
        ...prev,
        room_types: prev.room_types.filter(room => room !== roomNameToDelete)
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const dataToSave = {
      ...formData,
      amenities: formData.amenities.split(',').map(item => item.trim()).filter(Boolean),
      star_rating: parseInt(formData.star_rating),
      room_types: formData.room_types // ודא ששומרים את סוגי החדרים המעודכנים
    };
    console.log('💾 Saving hotel with room types:', dataToSave.room_types);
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
            {hotel ? "עריכת מלון" : "מלון חדש"}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="shadow-sm border-0">
              <CardHeader>
                  <CardTitle>פרטי המלון</CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <div>
                  <Label htmlFor="name">שם המלון *</Label>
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

                <div>
                    <Label htmlFor="star_rating">דירוג כוכבים *</Label>
                    <Input id="star_rating" type="number" min="1" max="5" value={formData.star_rating} onChange={(e) => handleInputChange('star_rating', e.target.value)} required />
                </div>

                <div>
                  <Label htmlFor="description">תיאור בעברית</Label>
                  <Textarea 
                    id="description" 
                    value={formData.description} 
                    onChange={(e) => handleInputChange('description', e.target.value)} 
                    rows={4} 
                    placeholder="תיאור המלון בעברית ללקוחות..."
                  />
                </div>
                
                <div>
                  <Label htmlFor="location">מיקום</Label>
                  <Input id="location" value={formData.location} onChange={(e) => handleInputChange('location', e.target.value)} />
                </div>

                <div>
                  <Label htmlFor="amenities">שירותים (מופרדים בפסיק)</Label>
                  <Input id="amenities" value={formData.amenities} onChange={(e) => handleInputChange('amenities', e.target.value)} />
                </div>
                
                <div className="space-y-2 pt-2">
                    <Label htmlFor="new_room_type">סוגי חדרים</Label>
                    <div className="flex gap-2">
                        <Input 
                            id="new_room_type" 
                            value={newRoomType}
                            onChange={(e) => setNewRoomType(e.target.value)}
                            placeholder="הקלד שם חדר חדש..."
                        />
                        <Button type="button" variant="outline" onClick={handleAddNewRoomType}>
                            הוסף
                        </Button>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2">
                        {formData.room_types.length > 0 ? (
                            formData.room_types.map(room => (
                                <Badge key={room} variant="secondary" className="pl-3 pr-1 py-1 text-sm bg-blue-100 text-blue-800 border border-blue-200">
                                    {room}
                                    <Button 
                                        type="button"
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-5 w-5 ml-1 rounded-full hover:bg-blue-200" 
                                        onClick={() => handleDeleteRoomType(room)}
                                    >
                                        <X className="w-3 h-3" />
                                    </Button>
                                </Badge>
                            ))
                        ) : (
                            <p className="text-xs text-gray-500">עדיין לא הוספו סוגי חדרים</p>
                        )}
                    </div>
                </div>

                <div className="pt-4">
                    <Label>תמונות המלון</Label>
                    <div className="grid grid-cols-3 gap-4 my-4">
                      {formData.image_urls.map(url => (
                        <div key={url} className="relative group">
                          <img src={url} alt="Hotel" className="w-full h-24 object-cover rounded-md" />
                          <Button 
                            type="button" 
                            variant="destructive" 
                            size="icon" 
                            className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => handleDeleteImage(url)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                        <Label htmlFor="image-upload" className="flex-1">
                            <Button type="button" variant="outline" className="w-full" asChild>
                                <div className="flex items-center justify-center cursor-pointer">
                                    {isUploading ? (
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    ) : (
                                        <Upload className="w-4 h-4 mr-2" />
                                    )}
                                    העלה תמונות
                                </div>
                            </Button>
                        </Label>
                        <Input id="image-upload" type="file" multiple accept="image/*" className="hidden" onChange={handleImageUpload} disabled={isUploading} />
                    </div>
                </div>

              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
             <Card className="shadow-sm border-0">
                <CardHeader>
                  <CardTitle>פרטי קשר</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                   <div>
                      <Label htmlFor="contact_website">אתר אינטרנט *</Label>
                      <Input 
                        id="contact_website" 
                        value={formData.contact_info.website || ''} 
                        onChange={(e) => handleContactChange('website', e.target.value)} 
                        placeholder="https://www.hotel-website.com"
                        required
                      />
                  </div>
                   <div>
                      <Label htmlFor="contact_email">אימייל כללי</Label>
                      <Input id="contact_email" type="email" value={formData.contact_info.email || ''} onChange={(e) => handleContactChange('email', e.target.value)} />
                  </div>
                   <div>
                      <Label htmlFor="contact_reservations_email">אימייל מחלקת הזמנות</Label>
                      <Input 
                        id="contact_reservations_email" 
                        type="email" 
                        value={formData.contact_info.reservations_email || ''} 
                        onChange={(e) => handleContactChange('reservations_email', e.target.value)}
                        placeholder="reservations@hotel.com"
                      />
                  </div>
                   <div>
                      <Label htmlFor="contact_phone">טלפון</Label>
                      <Input id="contact_phone" value={formData.contact_info.phone || ''} onChange={(e) => handleContactChange('phone', e.target.value)} />
                  </div>
                </CardContent>
            </Card>

             <Card className="shadow-sm border-0">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-green-600"/>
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
                                    <TableHead>חדר</TableHead>
                                    <TableHead>תקופה</TableHead>
                                    <TableHead>NET</TableHead>
                                    <TableHead>SALE</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {pricingRecords.map(p => (
                                    <TableRow key={p.id}>
                                        <TableCell>{p.room_type}</TableCell>
                                        <TableCell>{safeFormat(p.start_date)} - {safeFormat(p.end_date)}</TableCell>
                                        <TableCell>฿{p.net_price_per_night}</TableCell>
                                        <TableCell className="text-green-600 font-semibold">฿{p.sale_price_per_night}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    ) : (
                        <p className="text-sm text-gray-500">לא נמצא תמחור חוזים עבור מלון זה.</p>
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