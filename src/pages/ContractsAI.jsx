export const isPublic = false;

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Brain, Hotel as HotelIcon, Sparkles, Car } from 'lucide-react';
import { useLanguage } from '../components/language/LanguageProvider';

export default function ContractsAI() {
  const { t, isRTL } = useLanguage();
  const [activeTab, setActiveTab] = useState('hotels');

  return (
    <div className={`p-8 bg-gradient-to-br from-purple-50 via-white to-blue-50 min-h-screen`} dir={isRTL ? 'rtl' : 'ltr'} style={{ textAlign: isRTL ? 'right' : 'left' }}>
      <div className="max-w-7xl mx-auto">
        <div className={`flex justify-between items-center mb-8`}>
          <div className="flex items-center gap-4">
            <div className="bg-gradient-to-r from-purple-500 to-blue-600 p-4 rounded-2xl shadow-xl">
              <Brain className="w-10 h-10 text-white" />
            </div>
            <div style={{ textAlign: isRTL ? 'right' : 'left' }}>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
                תמחור AI
              </h1>
              <p className="text-lg text-gray-600 mt-2">
                מערכת תמחור חכמה לחוזי מלונות, אטרקציות והסעות
              </p>
            </div>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-8 bg-white shadow-lg rounded-xl">
            <TabsTrigger 
              value="hotels" 
              className="flex items-center gap-3 data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-500 data-[state=active]:text-white rounded-lg transition-all duration-300"
            >
              <HotelIcon className="w-5 h-5" />
              מלונות
            </TabsTrigger>
            <TabsTrigger 
              value="attractions" 
              className="flex items-center gap-3 data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500 data-[state=active]:to-teal-500 data-[state=active]:text-white rounded-lg transition-all duration-300"
            >
              <Sparkles className="w-5 h-5" />
              אטרקציות
            </TabsTrigger>
            <TabsTrigger 
              value="transfers" 
              className="flex items-center gap-3 data-[state=active]:bg-gradient-to-r data-[state=active]:from-orange-500 data-[state=active]:to-red-500 data-[state=active]:text-white rounded-lg transition-all duration-300"
            >
              <Car className="w-5 h-5" />
              הסעות
            </TabsTrigger>
          </TabsList>

          <TabsContent value="hotels" className="mt-8">
            <Card className="bg-white/80 backdrop-blur-sm shadow-2xl border-0 rounded-2xl overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-blue-500 to-purple-500 text-white p-6">
                <CardTitle className="flex items-center gap-3 text-xl">
                  <HotelIcon className="w-6 h-6" />
                  תמחור מלונות AI
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <iframe 
                  src="/HotelPricingAI" 
                  className="w-full h-[800px] border-0"
                  title="תמחור מלונות AI"
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="attractions" className="mt-8">
            <Card className="bg-white/80 backdrop-blur-sm shadow-2xl border-0 rounded-2xl overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-green-500 to-teal-500 text-white p-6">
                <CardTitle className="flex items-center gap-3 text-xl">
                  <Sparkles className="w-6 h-6" />
                  תמחור אטרקציות AI
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                 <iframe 
                  src="/AttractionPricingAI" 
                  className="w-full h-[800px] border-0"
                  title="תמחור אטרקציות AI"
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="transfers" className="mt-8">
            <Card className="bg-white/80 backdrop-blur-sm shadow-2xl border-0 rounded-2xl overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-orange-500 to-red-500 text-white p-6">
                <CardTitle className="flex items-center gap-3 text-xl">
                  <Car className="w-6 h-6" />
                  תמחור הסעות AI
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                 <iframe 
                  src="/TransferPricingAI" 
                  className="w-full h-[800px] border-0"
                  title="תמחור הסעות AI"
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}