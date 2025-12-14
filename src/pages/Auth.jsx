import React, { useState, useEffect } from 'react';
import { InternalUser } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Building2, Eye, EyeOff, AlertCircle, Globe, Loader2, Shield } from 'lucide-react';
import { useAuth } from '../components/auth/AuthProvider';
import { useLanguage } from '../components/language/LanguageProvider';

export default function Auth() {
  const { t, isRTL, language, switchLanguage } = useLanguage();
  const [step, setStep] = useState('login'); // 'login' או 'twoFactor'
  const [formData, setFormData] = useState({ username: '', password: '', twoFactorCode: '' });
  const [rememberMe, setRememberMe] = useState(false);
  const [pendingUser, setPendingUser] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();

  useEffect(() => {
    const savedUsername = localStorage.getItem('remember_me_username');
    if (savedUsername) {
      setFormData((p) => ({ ...p, username: savedUsername }));
      setRememberMe(true);
    }
  }, []);

  const hashPassword = async (password) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  };

  const verifyTOTP = async (token, secret) => {
    try {
      const base32Decode = (base32) => {
        const base32chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        const a = Array.from(base32.toUpperCase().replace(/=/g, ''));
        let bits = '';
        for (let i = 0; i < a.length; i++) {
          const val = base32chars.indexOf(a[i]);
          if (val === -1) throw new Error('Invalid Base32 character');
          bits += val.toString(2).padStart(5, '0');
        }
        const bytes = [];
        for (let i = 0; i < bits.length; i += 8) {
          const chunk = bits.slice(i, i + 8);
          if (chunk.length >= 2) {// Ensure at least two bits for a valid byte, otherwise it's padding
            bytes.push(parseInt(chunk, 2));
          }
        }
        // Remove potential trailing null bytes if they were padding
        let lastByteIndex = bytes.length - 1;
        while (lastByteIndex >= 0 && bytes[lastByteIndex] === 0 && bits.length % 8 !== 0) {// Only remove if it was padding, not actual zero byte
          lastByteIndex--;
        }
        return new Uint8Array(bytes.slice(0, lastByteIndex + 1));
      };

      const decodedSecret = base32Decode(secret);
      const key = await crypto.subtle.importKey('raw', decodedSecret, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);

      // Check current time step and adjacent steps (for clock skew tolerance)
      for (let i = -1; i <= 1; i++) {
        const timeStep = Math.floor(Date.now() / 30000) + i;
        const buffer = new ArrayBuffer(8);
        const view = new DataView(buffer);
        // TOTP uses Unix time in 30-second intervals, big-endian
        view.setUint32(0, 0, false); // High 32 bits (most often 0 for current timestamps)
        view.setUint32(4, timeStep, false); // Low 32 bits

        const hmacResult = await crypto.subtle.sign('HMAC', key, buffer);
        const hash = new Uint8Array(hmacResult);
        const offset = hash[hash.length - 1] & 0xf;
        const code = ((hash[offset] & 0x7f) << 24 | (hash[offset + 1] & 0xff) << 16 | (hash[offset + 2] & 0xff) << 8 | hash[offset + 3] & 0xff) % 1000000;
        const totp = code.toString().padStart(6, '0');
        if (totp === token) {
          return true;
        }
      }
      return false;
    } catch (e) {
      console.error("TOTP verification error", e);
      return false;
    }
  };


  const handleLogin = async (e) => {
    e.preventDefault();
    if (!formData.username || !formData.password) {
      setError(isRTL ? "נא למלא שם משתמש וסיסמה." : "Please fill in username and password.");
      return;
    }
    setIsLoading(true);
    setError('');

    try {
      const users = await InternalUser.filter({ username: formData.username });

      if (users.length === 0) {
        setError(isRTL ? "שם משתמש לא קיים." : "Username not found.");
        setIsLoading(false);
        return;
      }

      const userToAuth = users[0];
      const hashedPassword = await hashPassword(formData.password);

      if (userToAuth.password_hash !== hashedPassword) {
        setError(isRTL ? "סיסמה שגויה." : "Wrong password.");
        setIsLoading(false);
        return;
      }

      if (!userToAuth.is_active) {
        setError(isRTL ? "החשבון שלך אינו פעיל." : "Your account is inactive.");
        setIsLoading(false);
        return;
      }

      // שמירת שם משתמש אם נבחר "זכור אותי"
      if (rememberMe) {
        localStorage.setItem('remember_me_username', formData.username);
      } else {
        localStorage.removeItem('remember_me_username');
      }

      // בדוק אם נדרש אימות דו-שלבי
      if (userToAuth.two_factor_enabled && userToAuth.two_factor_secret) {
        setPendingUser(userToAuth);
        setStep('twoFactor');
        setIsLoading(false);
      } else {
        // התחברות ישירה אם אין 2FA
        login(userToAuth);
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(isRTL ? `שגיאה בהתחברות: ${err.message}` : `Login error: ${err.message}`);
      setIsLoading(false);
    }
  };

  const handleTwoFactorVerify = async (e) => {
    e.preventDefault();
    if (!formData.twoFactorCode || formData.twoFactorCode.length !== 6) {
      setError(isRTL ? "נא להזין קוד בן 6 ספרות." : "Please enter a 6-digit code.");
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const isValidCode = await verifyTOTP(formData.twoFactorCode, pendingUser.two_factor_secret);

      if (isValidCode) {
        login(pendingUser);
      } else {
        setError(isRTL ? "קוד שגוי. נסה שוב." : "Invalid code. Try again.");
        setIsLoading(false);
      }
    } catch (err) {
      console.error('Two-factor verification error:', err);
      setError(isRTL ? "שגיאה באימות הקוד." : "Error verifying code.");
      setIsLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setStep('login');
    setPendingUser(null);
    setFormData({ ...formData, twoFactorCode: '' });
    setError('');
  };

  return (
    <div
      className={`flex items-center justify-center min-h-screen bg-cover bg-center`}
      style={{ backgroundImage: "url('https://images.unsplash.com/photo-1528181304800-259b08848526?q=80&w=2070&auto=format&fit=crop')" }}
      dir={isRTL ? 'rtl' : 'ltr'}>

        <div className="absolute inset-0 bg-black/30"></div>
        <div className={`absolute top-4 ${isRTL ? 'left-4' : 'right-4'}`}>
            <Button variant="outline" size="sm" onClick={switchLanguage} className="flex items-center gap-2 bg-white/80 backdrop-blur-sm">
                <Globe className="w-4 h-4" />
                {language === 'he' ? 'English' : 'עברית'}
            </Button>
        </div>
        <Card className="bg-white/90 backdrop-blur-sm shadow-2xl border-0 w-full max-w-md mx-4 z-10">
          <CardHeader className={`text-center space-y-4 pb-8`}>
            <div className="mx-auto w-20 h-20 bg-[var(--primary)] rounded-2xl flex items-center justify-center shadow-lg">
              <Building2 className="w-10 h-10 text-white" />
            </div>
            <div>
              <CardTitle className="text-3xl font-bold text-gray-800 font-heading">Thai Center</CardTitle>
              <p className="text-gray-600 mt-2">{t('agentLogin')}</p>
            </div>
          </CardHeader>
          <CardContent>
            {step === 'login' ?
          <form onSubmit={handleLogin} className="space-y-4">
                {error && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
                <div className="space-y-2">
                  <Label htmlFor="username">{t('username')}</Label>
                  <Input id="username" value={formData.username} onChange={(e) => setFormData((p) => ({ ...p, username: e.target.value }))} required />
                </div>
                <div className="space-y-2 relative">
                  <Label htmlFor="password">{t('password')}</Label>
                  <Input id="password" type={showPassword ? "text" : "password"} value={formData.password} onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))} required />
                  <Button type="button" variant="ghost" size="icon" className="absolute bottom-1 left-1 h-7 w-7" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <div className="flex items-center space-x-2 space-x-reverse">
                  <Checkbox
                    id="remember_me"
                    checked={rememberMe}
                    onCheckedChange={setRememberMe}
                  />
                  <Label htmlFor="remember_me" className="text-sm cursor-pointer">
                    {isRTL ? 'זכור אותי במכשיר הזה' : 'Remember me on this device'}
                  </Label>
                </div>
                <Button type="submit" disabled={isLoading} className="bg-[#9fe594] text-slate-950 px-4 py-2 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 whitespace-nowrap ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-primary/90 w-full h-12 hover:bg-opacity-90 shadow-lg">
                  {isLoading ? <Loader2 className="animate-spin" /> : t('login')}
                </Button>
              </form> :

          <form onSubmit={handleTwoFactorVerify} className="space-y-4">
                <div className="text-center mb-4">
                  <Shield className="w-12 h-12 text-[var(--primary)] mx-auto mb-2" />
                  <h3 className="text-lg font-semibold">{t('twoFactorTitle')}</h3>
                  <p className="text-gray-600 text-sm">{t('twoFactorSubtitle')}</p>
                </div>
                {error && <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertDescription>{error}</AlertDescription></Alert>}
                <div className="space-y-2">
                  <Label htmlFor="twoFactorCode">קוד אימות</Label>
                  <Input
                id="twoFactorCode"
                value={formData.twoFactorCode}
                onChange={(e) => setFormData((p) => ({ ...p, twoFactorCode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                placeholder=""
                maxLength={6}
                className="text-center text-2xl tracking-widest"
                required />

                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={handleBackToLogin} className="flex-1">
                    חזור
                  </Button>
                  <Button type="submit" disabled={isLoading} className="bg-[#9fe594] text-slate-950 px-4 py-2 text-sm font-medium rounded-md inline-flex items-center justify-center gap-2 whitespace-nowrap ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-primary/90 h-10 flex-1 hover:bg-opacity-90">
                    {isLoading ? <Loader2 className="animate-spin" /> : t('verify')}
                  </Button>
                </div>
              </form>
          }
          </CardContent>
        </Card>
    </div>);

}