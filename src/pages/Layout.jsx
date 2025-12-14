
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  LayoutDashboard,
  FileText,
  Calendar,
  Users,
  MapPin,
  LogOut,
  Building2,
  CheckSquare,
  Hotel,
  Sparkles,
  Brain,
  Receipt,
  Calculator,
  Globe,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthProvider, useAuth } from './components/auth/AuthProvider';
import { LanguageProvider, useLanguage } from './components/language/LanguageProvider';
import Auth from './pages/Auth';
import CurrencyConverter from './components/accounting/CurrencyConverter';

const CLIENT_FACING_PAGES = ["QuotePublicView", "VoucherPublicView", "ReceiptPublicView"];

function AppLayout({ children, currentPageName }) {
    const { user, logout, hasPageAccess } = useAuth();
    const { language, switchLanguage, t, isRTL } = useLanguage();
    const [showCurrencyConverter, setShowCurrencyConverter] = useState(false);

    if (!user) {
      return <Auth />;
    }

    return (
      <>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&family=Inter:wght@400;500;700&display=swap');
          
          :root {
            --background: #FDFDFC;
            --foreground: #1a202c;
            --card: #ffffff;
            --card-foreground: #1a202c;
            --primary: #0D4740;
            --primary-foreground: #F7F5F2;
            --secondary: #E59500;
            --secondary-foreground: #0D4740;
            --border: #e2e8f0;
            --input: #e2e8f0;
            --ring: #E59500;
          }
          
          body {
            font-family: 'Inter', sans-serif;
            background-color: var(--background);
          }

          h1, h2, h3, h4, h5, h6, .font-heading {
            font-family: 'Poppins', sans-serif;
          }
        `}</style>
        <div className="min-h-screen flex w-full" dir={isRTL ? 'rtl' : 'ltr'}>
          <div className="w-64 shadow-2xl flex flex-col z-10" style={{ backgroundColor: '#0D4740', color: '#F7F5F2' }}>
            <div className="p-6 border-b border-white/10">
              <h2 className="text-2xl font-bold text-center text-white font-heading">Thai Center</h2>
            </div>
            <nav className="flex-1 p-4 space-y-2">
              {getNavigationItems(user, t, hasPageAccess).map((item) => {
                const isCurrentPage = currentPageName === item.path;
                return (
                  <Link
                    key={item.name}
                    to={createPageUrl(item.path)}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-300 font-medium ${
                      isCurrentPage
                        ? "bg-[var(--secondary)] text-[var(--secondary-foreground)] shadow-lg"
                        : "hover:bg-white/10"
                    }`}
                    style={{ textAlign: isRTL ? 'right' : 'left', direction: isRTL ? 'rtl' : 'ltr' }}
                  >
                    <item.icon className="w-5 h-5" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/10">
              <div className={`flex items-center gap-3 mb-4`} style={{ direction: isRTL ? 'rtl' : 'ltr' }}>
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <div style={{ textAlign: isRTL ? 'right' : 'left' }}>
                  <p className="font-semibold text-sm">{user.full_name}</p>
                  <p className="text-xs opacity-70">{user.role}</p>
                </div>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full flex items-center justify-center gap-2 bg-transparent border-white/30 hover:bg-white/10 text-white" 
                onClick={logout}
              >
                <LogOut className={`w-4 h-4`} />
                <span>{t('logout')}</span>
              </Button>
            </div>
          </div>
          <div className="flex-1 flex flex-col">
            <div className={`bg-white border-b px-6 py-3 flex justify-between`}>
              <div className="flex items-center gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowCurrencyConverter(true)}
                  className="flex items-center gap-2"
                >
                  <Calculator className="w-4 h-4" />
                  {t('currencyConverter')}
                </Button>
              </div>
              <Button 
                variant="outline" 
                size="sm"
                onClick={switchLanguage}
                className="flex items-center gap-2"
              >
                <Globe className="w-4 h-4" />
                {language === 'he' ? 'English' : 'עברית'}
              </Button>
            </div>
            
            <main className="flex-1 overflow-y-auto" style={{ direction: isRTL ? 'rtl' : 'ltr' }}>
              {children}
            </main>
          </div>
        </div>
        
        {showCurrencyConverter && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="relative">
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setShowCurrencyConverter(false)}
                className={`absolute -top-10 ${isRTL ? '-right-2' : '-left-2'} bg-white hover:bg-gray-100 text-gray-700`}
              >
                ✕
              </Button>
              <CurrencyConverter 
                onConversion={(conversion) => {
                  console.log('המרה בוצעה:', conversion);
                }}
              />
            </div>
          </div>
        )}
      </>
    );
}

const getNavigationItems = (user, t, hasPageAccess) => {
  const allItems = [
    { name: t('dashboard'), icon: LayoutDashboard, path: "Dashboard" },
    { name: t('quotes'), icon: FileText, path: "Quotes" },
    { name: t('bookings'), icon: Calendar, path: "Bookings" },
    { name: t('availability'), icon: CheckSquare, path: "AvailabilityChecks" },
    { name: t('reports'), icon: Receipt, path: "Reports" },
    { name: t('accounting'), icon: Receipt, path: "Accounting" },
    { name: t('suppliers'), icon: Truck, path: "SupplierManagement" },
    { name: t('destinations'), icon: MapPin, path: "DestinationManagement" },
    { name: t('hotels'), icon: Hotel, path: "HotelManagement" },
    { name: t('attractions'), icon: Sparkles, path: "AttractionManagement" },
    { name: t('contractsAI'), icon: Brain, path: "ContractsAI" },
    { name: t('users'), icon: Users, path: "UserManagement" },
  ];

  return allItems.filter(item => hasPageAccess(item.path));
};

function LayoutSwitch({ children, currentPageName }) {
    const { user, isLoading } = useAuth();

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
        );
    }
    
    if (CLIENT_FACING_PAGES.includes(currentPageName)) {
        return children;
    }

    if (!user) {
        return <Auth />;
    }

    return <AppLayout currentPageName={currentPageName}>{children}</AppLayout>;
}

export default function Layout({ children, currentPageName }) {
  return (
    <LanguageProvider>
      <AuthProvider>
          <LayoutSwitch currentPageName={currentPageName}>
              {children}
          </LayoutSwitch>
      </AuthProvider>
    </LanguageProvider>
  );
}
