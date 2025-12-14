import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowRight, Save, Loader2, Shield, Key, Copy, RefreshCw } from "lucide-react";

const AVAILABLE_PAGES = [
  { id: "Dashboard", name: "לוח בקרה", category: "main" },
  { id: "Quotes", name: "הצעות מחיר", category: "main" },
  { id: "Bookings", name: "הזמנות", category: "main" },
  { id: "AvailabilityChecks", name: "בדיקת זמינות", category: "main" },
  { id: "Reports", name: "דוחות", category: "reports" },
  { id: "Accounting", name: "הנהלת חשבונות", category: "reports" },
  { id: "HotelManagement", name: "ניהול מלונות", category: "management" },
  { id: "DestinationManagement", name: "ניהול יעדים", category: "management" },
  { id: "AttractionManagement", name: "ניהול אטרקציות", category: "management" },
  { id: "ContractsAI", name: "תמחור AI", category: "management" },
  { id: "SupplierManagement", name: "ניהול ספקים", category: "management" },
  { id: "UserManagement", name: "ניהול משתמשים", category: "admin" }
];

export default function InternalUserForm({ user, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    full_name: user?.full_name || "",
    username: user?.username || "",
    role: user?.role || "user",
    custom_permissions: user?.custom_permissions || [],
    two_factor_enabled: user?.two_factor_enabled || false,
    is_active: user?.is_active ?? true,
    password: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [newTwoFactorSecret, setNewTwoFactorSecret] = useState("");
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const [qrError, setQrError] = useState(false);

  useEffect(() => {
    if (newTwoFactorSecret && formData.username) {
        const issuer = "Smile%20Siam"; 
        const account = encodeURIComponent(formData.username);
        const otpauthUri = `otpauth://totp/${issuer}:${account}?secret=${newTwoFactorSecret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
        
        // נסה קודם עם qr-server.com (חינמי ויציב)
        const qrServerUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(otpauthUri)}`;
        
        console.log('Generated TOTP URI:', otpauthUri);
        console.log('QR Server URL:', qrServerUrl);
        
        // בדיקה שהתמונה נטענת
        const testImage = new Image();
        testImage.onload = () => {
            setQrCodeUrl(qrServerUrl);
            setQrError(false);
        };
        testImage.onerror = () => {
            // גיבוי - נסה עם Google Charts
            const googleChartUrl = `https://chart.googleapis.com/chart?chs=200x200&cht=qr&chl=${encodeURIComponent(otpauthUri)}&choe=UTF-8`;
            const googleTestImage = new Image();
            googleTestImage.onload = () => {
                setQrCodeUrl(googleChartUrl);
                setQrError(false);
            };
            googleTestImage.onerror = () => {
                setQrError(true);
                setQrCodeUrl("");
            };
            googleTestImage.src = googleChartUrl;
        };
        testImage.src = qrServerUrl;
    } else {
        setQrCodeUrl("");
        setQrError(false);
    }
  }, [newTwoFactorSecret, formData.username]);

  const generateTwoFactorSecret = () => {
    // יצירת secret באורך 32 תווים (Base32)
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let secret = '';
    for (let i = 0; i < 32; i++) {
      secret += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    console.log('Generated 2FA Secret:', secret);
    setNewTwoFactorSecret(secret);
  };

  const copySecretToClipboard = () => {
    navigator.clipboard.writeText(newTwoFactorSecret).then(() => {
      alert('הקוד הסודי הועתק ללוח!');
    }).catch(() => {
      alert('לא ניתן להעתיק. אנא העתק ידנית.');
    });
  };

  const handlePermissionChange = (pageId, checked) => {
    setFormData(prev => ({
      ...prev,
      custom_permissions: checked 
        ? [...prev.custom_permissions, pageId]
        : prev.custom_permissions.filter(p => p !== pageId)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    const dataToSave = {
      full_name: formData.full_name,
      username: formData.username,
      role: formData.role,
      custom_permissions: formData.custom_permissions,
      two_factor_enabled: formData.two_factor_enabled,
      is_active: formData.is_active,
    };

    // אם מפעילים 2FA וזה משתמש חדש או שיש secret חדש
    if (formData.two_factor_enabled && newTwoFactorSecret) {
      dataToSave.two_factor_secret = newTwoFactorSecret;
    }

    if (formData.password) {
      const encoder = new TextEncoder();
      const data = encoder.encode(formData.password);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      dataToSave.password_hash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } else if (!user) {
      alert("חובה להזין סיסמה למשתמש חדש.");
      setIsLoading(false);
      return;
    }
    
    await onSave(dataToSave, !!user);
    setIsLoading(false);
  };

  const pagesByCategory = AVAILABLE_PAGES.reduce((acc, page) => {
    if (!acc[page.category]) acc[page.category] = [];
    acc[page.category].push(page);
    return acc;
  }, {});

  const categoryNames = {
    main: "עמודים ראשיים",
    reports: "דוחות וחשבונות",
    management: "ניהול",
    admin: "אדמיניסטרציה"
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen" dir="rtl">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" onClick={onCancel} size="sm">
            <ArrowRight className="w-4 h-4" />
          </Button>
          <h1 className="text-2xl font-bold text-gray-900">
            {user ? "עריכת משתמש" : "משתמש חדש"}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card className="shadow-sm border-0">
            <CardHeader>
              <CardTitle>פרטי משתמש בסיסיים</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="full_name">שם מלא *</Label>
                <Input id="full_name" value={formData.full_name} onChange={(e) => setFormData(p => ({...p, full_name: e.target.value}))} required />
              </div>
              <div>
                <Label htmlFor="username">שם משתמש (באנגלית) *</Label>
                <Input id="username" value={formData.username} onChange={(e) => setFormData(p => ({...p, username: e.target.value}))} required disabled={!!user} />
                {user && <p className="text-xs text-gray-500 mt-1">לא ניתן לשנות שם משתמש קיים.</p>}
              </div>
              <div>
                <Label htmlFor="role">תפקיד *</Label>
                <Select value={formData.role} onValueChange={(value) => setFormData(p => ({...p, role: value}))} required>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">סוכן (User)</SelectItem>
                    <SelectItem value="manager">מנהל (Manager)</SelectItem>
                    <SelectItem value="admin">אדמין (Admin)</SelectItem>
                    <SelectItem value="accounting">הנהלת חשבונות (Accounting)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="password">{user ? "סיסמה חדשה (אופציונלי)" : "סיסמה *"}</Label>
                <Input id="password" type="password" value={formData.password} onChange={(e) => setFormData(p => ({...p, password: e.target.value}))} required={!user} />
                {user && <p className="text-xs text-gray-500 mt-1">השאר ריק כדי לא לשנות את הסיסמה הנוכחית.</p>}
              </div>
              <div className="flex items-center space-x-2 space-x-reverse">
                <Switch id="is_active" checked={formData.is_active} onCheckedChange={(checked) => setFormData(p => ({...p, is_active: checked}))} />
                <Label htmlFor="is_active">משתמש פעיל</Label>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-0">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-600" />
                אבטחה ואימות דו-שלבי
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-2 space-x-reverse">
                <Switch 
                  id="two_factor_enabled" 
                  checked={formData.two_factor_enabled} 
                  onCheckedChange={(checked) => {
                    setFormData(p => ({...p, two_factor_enabled: checked}));
                    if (checked && (!user || (user && !user.two_factor_enabled))) { // Only generate if it's a new user or existing user who didn't have 2FA
                      generateTwoFactorSecret();
                    }
                    if (!checked) {
                        setNewTwoFactorSecret("");
                    }
                  }} 
                />
                <Label htmlFor="two_factor_enabled">הפעל אימות דו-שלבי (Google Authenticator)</Label>
              </div>

              {/* כפתור איפוס שמופיע רק למשתמש קיים עם 2FA פעיל וכאשר לא מוצג קוד חדש */}
              {user && user.two_factor_enabled && !newTwoFactorSecret && formData.two_factor_enabled && (
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <p className="text-sm text-yellow-800 mb-2">
                        המשתמש כבר הגדיר אימות דו-שלבי. אם המשתמש איבד גישה, ניתן לאפס וליצור קוד חדש.
                    </p>
                    <Button type="button" variant="outline" size="sm" onClick={generateTwoFactorSecret}>
                        <RefreshCw className="w-4 h-4 ml-2"/>
                        אפס וצור קוד חדש
                    </Button>
                </div>
              )}

              {formData.two_factor_enabled && newTwoFactorSecret && (
                <div className="bg-blue-50 p-4 rounded-lg space-y-4">
                  <p className="text-sm text-blue-800">
                    <Key className="w-4 h-4 inline ml-1" />
                    סרוק את קוד ה-QR עם אפליקציית Google Authenticator, או הזן את הקוד הסודי ידנית:
                  </p>
                  <div className="flex flex-col md:flex-row items-center gap-6">
                      <div className="p-2 bg-white rounded-lg shadow-md">
                          {!qrError && qrCodeUrl ? (
                              <img 
                                  src={qrCodeUrl} 
                                  alt="QR Code for 2FA" 
                                  width="200" 
                                  height="200"
                                  className="border border-gray-200 rounded"
                                  onError={() => setQrError(true)}
                              />
                          ) : qrError ? (
                              <div className="w-[200px] h-[200px] bg-gray-200 flex items-center justify-center text-gray-600 text-sm text-center p-4">
                                  לא ניתן לטעון QR.<br/>
                                  השתמש בקוד הסודי למטה
                              </div>
                          ) : (
                              <div className="w-[200px] h-[200px] bg-gray-100 flex items-center justify-center">
                                  <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
                              </div>
                          )}
                          <p className="text-xs text-center text-gray-600 mt-2">קוד QR לסריקה</p>
                      </div>
                      <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                              <Label>קוד סודי</Label>
                              <Button type="button" variant="ghost" size="sm" onClick={copySecretToClipboard}>
                                  <Copy className="w-3 h-3" />
                              </Button>
                          </div>
                          <code className="block bg-white px-2 py-1 rounded text-xs break-all mt-1 font-mono border">{newTwoFactorSecret}</code>
                          <p className="text-xs text-gray-500 mt-2">יש לשמור קוד זה במקום בטוח. הוא לא יוצג שוב.</p>
                          <div className="text-xs text-blue-600 mt-3 space-y-1">
                              <p><strong>שלב 1:</strong> פתח את Google Authenticator</p>
                              <p><strong>שלב 2:</strong> לחץ על "+" והוסף חשבון</p>
                              <p><strong>שלב 3:</strong> בחר "סרוק QR" או "הזן מפתח הגדרה"</p>
                              <p><strong>שלב 4:</strong> אם הזנת ידנית - חשבון: Smile Siam ({formData.username})</p>
                          </div>
                      </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-sm border-0">
            <CardHeader>
              <CardTitle>הרשאות מותאמות אישית</CardTitle>
              <p className="text-sm text-gray-600">
                אם לא נבחרו הרשאות מותאמות, המשתמש יקבל הרשאות לפי התפקיד שלו.
                אם נבחרו הרשאות מותאמות, המשתמש יוכל לגשת רק לדפים שנבחרו כאן.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.entries(pagesByCategory).map(([category, pages]) => (
                <div key={category}>
                  <h4 className="font-semibold text-gray-800 mb-2">{categoryNames[category]}</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {pages.map(page => (
                      <div key={page.id} className="flex items-center space-x-2 space-x-reverse">
                        <Checkbox
                          id={`perm-${page.id}`}
                          checked={formData.custom_permissions.includes(page.id)}
                          onCheckedChange={(checked) => handlePermissionChange(page.id, checked)}
                        />
                        <Label htmlFor={`perm-${page.id}`} className="text-sm">{page.name}</Label>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>ביטול</Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? <Loader2 className="w-4 h-4 ml-2 animate-spin" /> : <Save className="w-4 h-4 ml-2" />}
              שמור
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}