import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Copy, Check, Share2, Mail, MessageSquare, X } from 'lucide-react';
import { createPageUrl } from '@/utils';

export default function PublicQuoteModal({ quote, isOpen, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !quote) return null;

  const publicUrl = `${window.location.origin}${createPageUrl('QuotePublicView')}?id=${quote.id}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleEmailShare = () => {
    const subject = encodeURIComponent(`הצעת מחיר ${quote.quote_number} מאת ThaiTravel Pro`);
    const body = encodeURIComponent(`שלום ${quote.client_name},\n\nמצורפת הצעת המחיר שלך לנסיעה לתאילנד:\n\n${publicUrl}\n\nבברכה,\nצוות ThaiTravel Pro`);
    window.open(`mailto:${quote.client_email}?subject=${subject}&body=${body}`);
  };

  const handleWhatsAppShare = () => {
    const message = encodeURIComponent(`שלום ${quote.client_name}! הצעת המחיר שלך לתאילנד מוכנה: ${publicUrl}`);
    window.open(`https://wa.me/?text=${message}`);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" dir="rtl">
      <Card className="w-full max-w-lg mx-4">
        <CardHeader className="bg-slate-50 p-6 space-y-1.5 flex flex-row items-center justify-between">
          <CardTitle>שתף הצעת מחיר</CardTitle>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="bg-slate-50 pt-0 p-6 space-y-4">
          <div>
            <Label>קישור ציבורי להצעת המחיר</Label>
            <div className="flex gap-2 mt-2">
              <Input value={publicUrl} readOnly className="font-mono text-sm" />
              <Button onClick={handleCopyLink} variant="outline">
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
            {copied && <p className="text-sm text-green-600 mt-1">הקישור הועתק!</p>}
          </div>

          <div className="flex gap-2">
            <Button onClick={handleEmailShare} className="flex-1">
              <Mail className="w-4 h-4 ml-2" />
              שלח באימייל
            </Button>
            <Button onClick={handleWhatsAppShare} variant="outline" className="flex-1">
              <MessageSquare className="w-4 h-4 ml-2" />
              שלח בווטסאפ
            </Button>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-semibold text-blue-900 mb-2">מידע על הקישור</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• הקישור מאפשר ללקוח לצפות בהצעת המחיר בצורה מעוצבת</li>
              <li>• ניתן לגשת אליו ללא התחברות</li>
              <li>• הקישור יישאר פעיל עד תוקף ההצעה</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>);

}