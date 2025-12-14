import React, { useState } from 'react';
import { CreditCardTransaction } from '@/api/entities';
import { Booking } from '@/api/entities';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CreditCard, X, Lock, CheckCircle, AlertTriangle } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';

export default function CreditCardChargeModal({ booking, onClose, onSuccess }) {
  const { user } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [formData, setFormData] = useState({
    amount: booking.total_sale_amount || '',
    currency: 'THB',
    card_number: '',
    expiry_month: '',
    expiry_year: '',
    cvv: '',
    card_holder_name: '',
    installments: 1,
    transaction_type: 'charge'
  });

  const getNextPaymentNumber = async () => {
    try {
      const currentYear = new Date().getFullYear();
      const allPayments = await base44.entities.Payment.list();
      const yearPayments = allPayments.filter(p => 
        p.payment_number?.startsWith(`REC-${currentYear}`)
      );
      const nextNum = yearPayments.length + 1;
      return `REC-${currentYear}-${String(nextNum).padStart(4, '0')}`;
    } catch (error) {
      console.error('Error getting payment number:', error);
      return `REC-${new Date().getFullYear()}-${Date.now()}`;
    }
  };

  const getNextSequenceNumber = async () => {
    try {
      const allPayments = await base44.entities.Payment.list();
      const maxSeq = allPayments.reduce((max, p) => {
        const seq = p.payment_sequence_number || 0;
        return seq > max ? seq : max;
      }, 0);
      return maxSeq + 1;
    } catch (error) {
      console.error('Error getting sequence number:', error);
      return Date.now();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsProcessing(true);

    try {
      // **בפרודקשן זה יהיה חיבור למערכת סליקה אמיתית**
      // כרגע זה סימולציה לפיתוח
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const mockApproval = Math.random() > 0.1; // 90% הצלחה לבדיקה

      if (mockApproval) {
        const transactionData = {
          booking_id: booking.id,
          transaction_id: `TXN${Date.now()}`,
          amount: parseFloat(formData.amount),
          currency: formData.currency,
          card_last_digits: formData.card_number.slice(-4),
          card_type: getCardType(formData.card_number),
          transaction_type: formData.transaction_type,
          status: 'approved',
          processed_by: user.full_name || user.username,
          installments: parseInt(formData.installments),
          bank_response: {
            approval_code: `${Math.floor(Math.random() * 900000) + 100000}`,
            response_code: '00',
            response_message: 'APPROVED'
          }
        };

        // שמור את הטרנזקציה בבסיס הנתונים
        await CreditCardTransaction.create(transactionData);

        // יצירת רשומת תשלום בהנהלת חשבונות
        const [paymentNumber, sequenceNumber] = await Promise.all([
          getNextPaymentNumber(),
          getNextSequenceNumber()
        ]);

        await base44.entities.Payment.create({
          payment_sequence_number: sequenceNumber,
          payment_number: paymentNumber,
          payment_type: 'incoming',
          booking_id: booking.id,
          booking_number: booking.booking_number,
          client_name: booking.client_name,
          amount: parseFloat(formData.amount),
          currency: formData.currency,
          payment_method: 'credit_card',
          payment_date: new Date().toISOString().split('T')[0],
          reference_number: transactionData.transaction_id,
          notes: `חיוב כרטיס אשראי - ${transactionData.card_type.toUpperCase()} ****${transactionData.card_last_digits} - אישור: ${transactionData.bank_response.approval_code}`,
          received_by: user?.full_name || user?.username || 'System',
          receipt_sent: false
        });

        // עדכן סטטוס התשלום של ההזמנה - לא משנים אוטומטית ל-paid
        // הסטטוס יתעדכן לפי סך כל התשלומים

        setResult({ success: true, data: transactionData });
        if (onSuccess) onSuccess(transactionData);
      } else {
        const errorData = {
          success: false,
          error: 'כרטיס נדחה על ידי הבנק',
          code: '05'
        };
        setResult(errorData);
      }
    } catch (error) {
      console.error('Error processing payment:', error);
      setResult({
        success: false,
        error: 'שגיאה טכנית במעבד התשלומים',
        code: 'ERR'
      });
    }

    setIsProcessing(false);
  };

  const getCardType = (cardNumber) => {
    const num = cardNumber.replace(/\D/g, '');
    if (num.startsWith('4')) return 'visa';
    if (num.startsWith('5') || num.startsWith('2')) return 'mastercard';
    if (num.startsWith('3')) return 'amex';
    return 'unknown';
  };

  const formatCardNumber = (value) => {
    const num = value.replace(/\D/g, '');
    return num.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  };

  if (result) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <Card className="w-full max-w-md mx-4" dir="rtl">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="flex items-center gap-2">
                {result.success ?
                <CheckCircle className="w-6 h-6 text-green-600" /> :

                <AlertTriangle className="w-6 h-6 text-red-600" />
                }
                {result.success ? 'החיוב אושר!' : 'החיוב נכשל'}
              </CardTitle>
              <Button variant="ghost" size="icon" onClick={onClose}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-right">
            {result.success ?
            <div className="text-center space-y-2">
                <div className="text-2xl font-bold text-green-600">
                  {result.data.currency === 'THB' ? '฿' : result.data.currency === 'ILS' ? '₪' : '$'}{result.data.amount.toLocaleString()}
                </div>
                <div className="text-sm text-gray-600">
                  אושר בהצלחה • {result.data.card_type.toUpperCase()} ****{result.data.card_last_digits}
                </div>
                <div className="text-xs text-gray-500">
                  קוד אישור: {result.data.bank_response.approval_code}
                </div>
              </div> :

            <Alert variant="destructive">
                <AlertDescription>
                  {result.error} (קוד: {result.code})
                </AlertDescription>
              </Alert>
            }
            
            <Button onClick={onClose} className="w-full">
              סגור
            </Button>
          </CardContent>
        </Card>
      </div>);

  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <Card className="w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto" dir="rtl">
        <CardHeader className="bg-slate-50 p-6 flex flex-col space-y-1.5">
          <div className="flex justify-between items-center">
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-6 h-6 text-blue-600" />
              חיוב כרטיס אשראי
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="bg-slate-50 pt-0 p-6">
          <div className="mb-4 p-3 bg-gray-50 rounded-lg text-right">
            <div className="text-sm text-gray-600">הזמנה: {booking.booking_number}</div>
            <div className="text-sm text-gray-600">לקוח: {booking.client_name}</div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="block text-right">סכום לחיוב *</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  required
                  dir="rtl" />

              </div>
              <div>
                <Label className="block text-right">מטבע</Label>
                <Select value={formData.currency} onValueChange={(v) => setFormData({ ...formData, currency: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="THB">฿ באט תאילנדי</SelectItem>
                    <SelectItem value="ILS">₪ שקל ישראלי</SelectItem>
                    <SelectItem value="USD">$ דולר אמריקאי</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="block text-right">מספר כרטיס אשראי *</Label>
              <Input
                value={formData.card_number}
                onChange={(e) => setFormData({ ...formData, card_number: formatCardNumber(e.target.value) })}
                placeholder="1234 5678 9012 3456"
                maxLength={19}
                required />

            </div>

            <div>
              <Label className="block text-right">שם בעל הכרטיס *</Label>
              <Input
                value={formData.card_holder_name}
                onChange={(e) => setFormData({ ...formData, card_holder_name: e.target.value })}
                placeholder="שם פרטי ומשפחה"
                required
                dir="rtl" />

            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label className="block text-right">חודש תוקף *</Label>
                <Select value={formData.expiry_month} onValueChange={(v) => setFormData({ ...formData, expiry_month: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="MM" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }, (_, i) =>
                    <SelectItem key={i + 1} value={String(i + 1).padStart(2, '0')}>
                        {String(i + 1).padStart(2, '0')}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="block text-right">שנת תוקף *</Label>
                <Select value={formData.expiry_year} onValueChange={(v) => setFormData({ ...formData, expiry_year: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="YY" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 10 }, (_, i) =>
                    <SelectItem key={i} value={String(new Date().getFullYear() + i).slice(-2)}>
                        {String(new Date().getFullYear() + i).slice(-2)}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="block text-right">CVV *</Label>
                <Input
                  type="password"
                  value={formData.cvv}
                  onChange={(e) => setFormData({ ...formData, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                  placeholder="123"
                  maxLength={4}
                  required />

              </div>
            </div>

            <div>
              <Label className="block text-right">מספר תשלומים</Label>
              <Select value={String(formData.installments)} onValueChange={(v) => setFormData({ ...formData, installments: parseInt(v) })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">תשלום אחד</SelectItem>
                  <SelectItem value="2">2 תשלומים</SelectItem>
                  <SelectItem value="3">3 תשלומים</SelectItem>
                  <SelectItem value="6">6 תשלומים</SelectItem>
                  <SelectItem value="12">12 תשלומים</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Alert>
              <Lock className="w-4 h-4" />
              <AlertDescription className="pr-4 text-right">
                החיוב מבוצע בחיבור מאובטח. פרטי הכרטיס לא נשמרים במערכת.
              </AlertDescription>
            </Alert>

            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={onClose} className="flex-1">
                ביטול
              </Button>
              <Button type="submit" disabled={isProcessing} className="flex-1 bg-blue-600 hover:bg-blue-700">
                {isProcessing ?
                <span className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    מעבד...
                  </span> :

                `חייב ${formData.currency === 'THB' ? '฿' : formData.currency === 'ILS' ? '₪' : '$'}${formData.amount}`
                }
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>);

}