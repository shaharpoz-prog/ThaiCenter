import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowRight, Save, Upload, Loader2, Image as ImageIcon } from "lucide-react";
import { UploadFile } from "@/api/integrations";

export default function DestinationForm({ destination, onSave, onCancel }) {
  const [formData, setFormData] = useState(destination || {
    name: "",
    region: "",
    description: "",
    popular_attractions: [],
    best_season: "",
    image_url: ""
  });
  const [isUploading, setIsUploading] = useState(false);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };
  
  const handleAttractionsChange = (e) => {
    setFormData(prev => ({...prev, popular_attractions: e.target.value.split(',').map(item => item.trim())}));
  };

  const handleImageUpload = async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      setIsUploading(true);
      try {
          const result = await UploadFile({ file });
          handleInputChange('image_url', result.file_url);
      } catch (error) {
          console.error("Error uploading image:", error);
          alert("שגיאה בהעלאת התמונה.");
      }
      setIsUploading(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen" dir="rtl">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" onClick={onCancel} size="sm">
            <ArrowRight className="w-4 h-4" />
          </Button>
          <h1 className="text-2xl font-bold text-gray-900">
            {destination ? "עריכת יעד" : "יעד חדש"}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div>
                <Label htmlFor="name">שם היעד *</Label>
                <Input id="name" value={formData.name} onChange={(e) => handleInputChange('name', e.target.value)} required />
              </div>
              
              <div>
                <Label htmlFor="region">אזור *</Label>
                 <Select value={formData.region} onValueChange={(value) => handleInputChange('region', value)} required>
                    <SelectTrigger><SelectValue placeholder="בחר אזור בתאילנד" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="north">צפון</SelectItem>
                      <SelectItem value="central">מרכז</SelectItem>
                      <SelectItem value="south">דרום</SelectItem>
                      <SelectItem value="east">מזרח</SelectItem>
                      <SelectItem value="northeast">צפון-מזרח</SelectItem>
                    </SelectContent>
                  </Select>
              </div>

              <div>
                <Label htmlFor="description">תיאור קצר</Label>
                <Textarea id="description" value={formData.description} onChange={(e) => handleInputChange('description', e.target.value)} />
              </div>

              <div>
                <Label>תמונת רקע ליעד</Label>
                {formData.image_url && (
                    <div className="my-2">
                        <img src={formData.image_url} alt="תצוגה מקדימה" className="w-full h-40 object-cover rounded-lg" />
                    </div>
                )}
                <Input id="image-upload" type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={isUploading}/>
                <Label htmlFor="image-upload" className="w-full">
                     <Button type="button" variant="outline" className="w-full mt-2" asChild>
                         <div className="flex items-center justify-center cursor-pointer">
                            {isUploading ? <Loader2 className="w-4 h-4 ml-2 animate-spin" /> : <Upload className="w-4 h-4 ml-2" />}
                            {formData.image_url ? "החלף תמונה" : "העלה תמונה"}
                         </div>
                     </Button>
                </Label>
              </div>

            </CardContent>
          </Card>
          
          <div className="flex justify-end gap-3">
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