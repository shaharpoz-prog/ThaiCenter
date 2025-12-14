import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';

const AuthContext = createContext(null);

const SESSION_TIMEOUT_MINUTES = 60;

// הרשאות בסיסיות לפי תפקיד (ברירת מחדל)
const DEFAULT_PAGE_PERMISSIONS = {
    admin: ["Dashboard", "Quotes", "Bookings", "Reports", "Accounting", "HotelManagement", "DestinationManagement", "AttractionManagement", "ContractsAI", "UserManagement", "AvailabilityChecks", "SupplierManagement"],
    manager: ["Dashboard", "Quotes", "Bookings", "Reports", "Accounting", "AvailabilityChecks", "SupplierManagement"],
    user: ["Dashboard", "Quotes", "Bookings", "AvailabilityChecks"],
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('internal_user_session');
    window.location.href = createPageUrl('Auth');
  }, []);

  // Hook לטיפול ב-Timeout
  useEffect(() => {
    const checkSessionTimeout = () => {
      const storedUser = localStorage.getItem('internal_user_session');
      if (storedUser) {
        const session = JSON.parse(storedUser);
        if (session.loginTime) {
          const loginTime = new Date(session.loginTime).getTime();
          const now = new Date().getTime();
          const diffMinutes = (now - loginTime) / (1000 * 60);

          if (diffMinutes > SESSION_TIMEOUT_MINUTES) {
            logout();
          }
        }
      }
    };

    const interval = setInterval(checkSessionTimeout, 60 * 1000);
    return () => clearInterval(interval);
  }, [logout]);

  useEffect(() => {
    const loadUserSession = async () => {
      const storedUser = localStorage.getItem('internal_user_session');
      if (storedUser) {
        const session = JSON.parse(storedUser);
        if(session.loginTime && (new Date().getTime() - new Date(session.loginTime).getTime()) / (1000 * 60) > SESSION_TIMEOUT_MINUTES) {
          localStorage.removeItem('internal_user_session');
          setUser(null);
        } else {
          // טען את פרטי המשתמש המעודכנים מהדאטאבייס
          try {
            const { InternalUser } = await import('@/api/entities');
            const updatedUser = await InternalUser.get(session.id);
            if (updatedUser && updatedUser.is_active) {
              const refreshedSession = {
                ...session,
                custom_permissions: updatedUser.custom_permissions || [],
                role: updatedUser.role,
                full_name: updatedUser.full_name,
              };
              setUser(refreshedSession);
              localStorage.setItem('internal_user_session', JSON.stringify(refreshedSession));
            } else {
              // אם המשתמש לא פעיל, התנתק
              localStorage.removeItem('internal_user_session');
              setUser(null);
            }
          } catch (error) {
            console.error('Failed to refresh user session:', error);
            // במקרה של שגיאה, השתמש בסשן הקיים
            setUser(session);
          }
        }
      }
      setIsLoading(false);
    };
    
    loadUserSession();
  }, []);

  const login = useCallback((userData) => {
    const userSession = {
        id: userData.id,
        username: userData.username,
        full_name: userData.full_name,
        role: userData.role,
        custom_permissions: userData.custom_permissions || [],
        two_factor_enabled: userData.two_factor_enabled || false,
        loginTime: new Date().toISOString(),
    };
    setUser(userSession);
    localStorage.setItem('internal_user_session', JSON.stringify(userSession));
    
    base44.entities.InternalUser.update(userData.id, { last_login: new Date().toISOString() }).catch(err => console.error("Failed to update last login", err));
  }, []);
  
  // פונקציה מתקדמת לבדיקת הרשאות - בודקת תחילה הרשאות מותאמות, ואז ברירת מחדל לפי תפקיד
  const hasPageAccess = useCallback((pageName) => {
    if (!user || !user.role) return false;
    
    // אם יש הרשאות מותאמות אישית, השתמש בהן
    if (user.custom_permissions && user.custom_permissions.length > 0) {
      return user.custom_permissions.includes(pageName);
    }
    
    // אחרת השתמש בהרשאות ברירת המחדל לפי התפקיד
    return DEFAULT_PAGE_PERMISSIONS[user.role]?.includes(pageName) || false;
  }, [user]);

  const value = { 
    user, 
    isLoading, 
    login, 
    logout, 
    hasPageAccess
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}