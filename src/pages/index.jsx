export const isPublic = true;

import React, { useEffect } from 'react';
import { useAuth } from '../components/auth/AuthProvider';
import { createPageUrl } from '@/utils';
import { useLanguage } from '../components/language/LanguageProvider';

export default function EntryPoint() {
    const { user, isLoading } = useAuth();
    const { t } = useLanguage();

    useEffect(() => {
        if (!isLoading) {
            if (user) {
                // אם יש משתמש, נשלח אותו ללוח הבקרה
                window.location.href = createPageUrl('Dashboard');
            }
            // אם אין משתמש, ה-LayoutSwitch יטפל בהצגת דף הכניסה (Auth.jsx)
        }
    }, [user, isLoading]);

    // בזמן שה-Auth Provider טוען את המשתמש, נציג חיווי טעינה
    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mb-4"></div>
            <p className="text-lg text-gray-700">{t('loadingSystem', {defaultValue: 'טוען מערכת...'})}</p>
        </div>
    );
}