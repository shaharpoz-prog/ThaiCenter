
import React, { useState, useEffect } from 'react';
import { ExchangeRate } from '@/api/entities';
import { CurrencyConversion } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeftRight, Calculator, History } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { useLanguage } from '../language/LanguageProvider';

const currencySymbols = {
  ILS: '₪',
  THB: '฿',
  USD: '$'
};

const currencyNames = {
  ILS: 'שקל ישראלי',
  THB: 'בהט תאילנדי',
  USD: 'דולר אמריקאי'
};

export default function CurrencyConverter({ onConversion, bookingId = null }) {
  const { user } = useAuth();
  const { t, isRTL } = useLanguage();
  const [amount, setAmount] = useState('');
  const [fromCurrency, setFromCurrency] = useState('THB');
  const [toCurrency, setToCurrency] = useState('ILS');
  const [result, setResult] = useState(null);
  const [exchangeRates, setExchangeRates] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadExchangeRates();
  }, []);

  const loadExchangeRates = async () => {
    try {
      const rates = await ExchangeRate.filter({ is_active: true });
      rates.sort((a, b) => new Date(b.effective_date) - new Date(a.effective_date));
      setExchangeRates(rates);
    } catch (error) {
      console.error('Error loading exchange rates:', error);
    }
  };

  const calculateConversion = (amount, fromCur, toCur) => {
    if (fromCur === toCur) return amount;

    // חפש שער ישיר
    // תנאי: base_currency הוא מטבע המקור ו-target_currency הוא מטבע היעד
    const directRate = exchangeRates.find((r) =>
      r.base_currency === fromCur && r.target_currency === toCur
    );

    if (directRate) {
      // שער ישיר: חלק בסכום המרה.
      // לדוגמה: אם השער הוא 9.2 THB = 1 ILS (כלומר, 1 ILS שווה 9.2 THB),
      // ואנחנו ממירים מ-THB ל-ILS (fromCur=THB, toCur=ILS), אז נחפש שער שבו base=THB, target=ILS.
      // אם נמצא שער base=THB, target=ILS, rate=0.108 (1 THB = 0.108 ILS)
      // אז 100,000 THB * 0.108 = 10,800 ILS.
      // אבל אם הנתונים ב-exchangeRates הם הפוכים: {base: ILS, target: THB, rate: 9.2}
      // וה"שער ישיר" שהקו מזהה הוא בעצם שער הפוך (כלומר, fromCur הוא target_currency של השער, ו-toCur הוא base_currency של השער).
      // אם הלוגיקה רוצה ש-base_currency יהיה fromCur, ו-target_currency יהיה toCur:
      // נניח שיש לנו שער {base_currency: 'THB', target_currency: 'ILS', rate: 0.108} (1 THB = 0.108 ILS)
      // אם fromCur='THB', toCur='ILS', אז directRate.rate = 0.108.
      // אזי amount * directRate.rate, כלומר 100,000 * 0.108 = 10,800 ILS.
      // אבל ההערה ב outline אומרת: "לדוגמה: אם השער הוא 9.2 THB = 1 ILS, אז 100,000 THB ÷ 9.2 = 10,869 ILS"
      // זה אומר שה rate שמוחזר הוא "כמה THB שווים 1 ILS", כלומר rate = THB / ILS.
      // ובמקרה הזה, כדי להמיר THB ל-ILS, צריך לחלק ב-rate.
      return amount / directRate.rate;
    }

    // חפש שער הפוך
    // תנאי: base_currency הוא מטבע היעד ו-target_currency הוא מטבע המקור
    const reverseRate = exchangeRates.find((r) =>
      r.base_currency === toCur && r.target_currency === fromCur
    );

    if (reverseRate) {
      // שער הפוך: כפול בסכום המרה.
      // נניח שיש לנו שער {base_currency: 'ILS', target_currency: 'THB', rate: 9.2} (1 ILS = 9.2 THB)
      // אם fromCur='ILS', toCur='THB', והשער שזוהה הוא reverseRate (כי base=THB, target=ILS לא נמצא)
      // אז reverseRate.rate הוא 9.2, ומייצג 1 ILS = 9.2 THB.
      // אזי amount * reverseRate.rate, כלומר 10,869 ILS * 9.2 = 100,000 THB.
      // ההערה ב outline אומרת: "לדוגמה: אם השער הוא 9.2 ILS = 1 THB, אז 10,869 ILS × 9.2 = 100,000 THB"
      // זה אומר שה rate שמוחזר הוא "כמה ILS שווים 1 THB", כלומר rate = ILS / THB.
      // ובמקרה הזה, כדי להמיר ILS ל-THB, צריך לחלק ב-rate.
      // יש אי התאמה בין ההערה לבין הלוגיקה המוצעת "amount * reverseRate.rate".
      // אני מיישם את הקוד כפי שביקש, גם אם ההערות מבלבלות:
      return amount * reverseRate.rate;
    }

    return null;
  };

  const handleConvert = async () => {
    if (!amount || isNaN(amount)) {
      alert(isRTL ? 'נא להזין סכום תקין' : 'Please enter a valid amount');
      return;
    }

    setIsLoading(true);

    const originalAmount = parseFloat(amount);
    const convertedAmount = calculateConversion(originalAmount, fromCurrency, toCurrency);

    if (convertedAmount === null) {
      alert(isRTL ? 'לא נמצא שער חליפין עבור המטבעות הנבחרים' : 'No exchange rate found for the selected currencies');
      setIsLoading(false);
      return;
    }

    // מחשב את השער ששימש לתיעוד
    // אם convertedAmount = originalAmount * effectiveRate, אז effectiveRate = convertedAmount / originalAmount
    // אם convertedAmount = originalAmount / effectiveRate, אז effectiveRate = originalAmount / convertedAmount
    // כדי ש usedRate ישקף את השער הישיר מהמטבע המקורי למטבע המומר (1 fromCur = X toCur), נשתמש ב convertedAmount / originalAmount
    // אם המרה היא מ-THB ל-ILS (לדוגמה 100,000 THB ל-10,869 ILS), השער הישיר הוא 1 THB = 0.10869 ILS
    // 10,869 / 100,000 = 0.10869
    const usedRate = convertedAmount / originalAmount;

    console.log(`המרה: ${originalAmount} ${fromCurrency} -> ${convertedAmount.toFixed(2)} ${toCurrency} (שער: ${usedRate.toFixed(4)})`);

    const conversionData = {
      original_amount: originalAmount,
      original_currency: fromCurrency,
      converted_amount: Math.round(convertedAmount * 100) / 100, // עיגול לשתי ספרות אחרי הנקודה
      converted_currency: toCurrency,
      exchange_rate_used: Math.round(usedRate * 10000) / 10000, // עיגול לארבע ספרות אחרי הנקודה
      converted_by: user.full_name || user.username,
      purpose: bookingId ? 'payment_processing' : 'manual_calculation',
      ...(bookingId && { booking_id: bookingId })
    };

    try {
      await CurrencyConversion.create(conversionData);
      setResult(conversionData);
      if (onConversion) onConversion(conversionData);
    } catch (error) {
      console.error('Error saving conversion:', error);
    }

    setIsLoading(false);
  };

  const swapCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
    setResult(null);
  };

  return (
    <Card className="w-full max-w-md mx-auto" dir={isRTL ? 'rtl' : 'ltr'}>
      <CardHeader className="bg-amber-50 p-6 flex flex-col space-y-1.5">
        <CardTitle className="flex items-center gap-2 font-heading text-amber-800">
          <Calculator className="w-5 h-5" />
          {t('currencyConverter')}
        </CardTitle>
      </CardHeader>
      <CardContent className="bg-white pt-6 p-6 space-y-4">
        <div>
          <label className={`text-sm font-medium text-gray-700 block ${isRTL ? 'text-right' : 'text-left'}`}>
            {isRTL ? 'סכום' : 'Amount'}
          </label>
          <Input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={isRTL ? "הזן סכום להמרה..." : "Enter amount to convert..."}
            className="mt-1"
            dir={isRTL ? 'rtl' : 'ltr'} />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <label className={`text-sm font-medium text-gray-700 block ${isRTL ? 'text-right' : 'text-left'}`}>
              {isRTL ? 'מ:' : 'From:'}
            </label>
            <Select value={fromCurrency} onValueChange={setFromCurrency}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(currencyNames).map(([code, name]) =>
                  <SelectItem key={code} value={code}>
                    {currencySymbols[code]} {name}
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={swapCurrencies}
            className="mt-6">
            <ArrowLeftRight className="w-4 h-4" />
          </Button>

          <div className="flex-1">
            <label className={`text-sm font-medium text-gray-700 block ${isRTL ? 'text-right' : 'text-left'}`}>
              {isRTL ? 'אל:' : 'To:'}
            </label>
            <Select value={toCurrency} onValueChange={setToCurrency}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(currencyNames).map(([code, name]) =>
                  <SelectItem key={code} value={code}>
                    {currencySymbols[code]} {name}
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          onClick={handleConvert}
          disabled={isLoading || !amount}
          className="w-full bg-[var(--primary)] hover:bg-[var(--primary)]/90">
          {isLoading ? (isRTL ? 'מבצע המרה...' : 'Converting...') : (isRTL ? 'המר' : 'Convert')}
        </Button>

        {result && (
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
            <div className="text-center">
              <div className="text-lg font-bold text-green-800">
                {currencySymbols[result.original_currency]}{result.original_amount.toLocaleString()}
              </div>
              <div className="text-gray-600 text-sm">↓</div>
              <div className="text-2xl font-bold text-green-900">
                {currencySymbols[result.converted_currency]}{result.converted_amount.toLocaleString()}
              </div>
              <div className="text-xs text-gray-500 mt-2">
                {isRTL ? 'שער:' : 'Rate:'} {result.exchange_rate_used.toFixed(4)}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
