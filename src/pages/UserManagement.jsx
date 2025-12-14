
export const isPublic = false;

import React, { useState, useEffect, useCallback } from "react";
import { InternalUser } from "@/api/entities"; // שימוש ב-InternalUser
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Edit, Trash2, Users as UsersIcon, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format, isValid, parseISO } from 'date-fns';
import { he } from 'date-fns/locale';
import { useAuth } from '../components/auth/AuthProvider';
import { Alert, AlertDescription } from "@/components/ui/alert";
import InternalUserForm from "../components/management/InternalUserForm";


const safeFormat = (dateInput, formatStr = 'dd/MM/yyyy HH:mm', { fallback = 'לא הוגדר' } = {}) => {
  if (!dateInput) return fallback;
  try {
    const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
    return isValid(date) ? format(date, formatStr, { locale: he }) : 'תאריך לא תקין';
  } catch (error) {
    return 'תאריך לא תקין';
  }
};

export default function UserManagement() {
  const { user: currentUser, hasPageAccess } = useAuth(); // שימוש ב-hasPageAccess
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [error, setError] = useState(null);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const usersData = await InternalUser.list('-created_date');
      setUsers(usersData || []);
    } catch (err) {
      setError(`שגיאה בטעינת משתמשים: ${err.message}`);
      console.error("Error loading users:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasPageAccess('UserManagement')) { // בדיקה דרך hasPageAccess
      loadUsers();
    }
  }, [currentUser, loadUsers, hasPageAccess]);

  const handleCreate = () => {
    setEditingUser(null);
    setShowForm(true);
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    setShowForm(true);
  };

  const handleDelete = async (userId, userName) => {
    if (window.confirm(`האם אתה בטוח שברצונך למחוק את המשתמש ${userName}?`)) {
      try {
        await InternalUser.delete(userId);
        await loadUsers();
      } catch (error) {
        alert("שגיאה במחיקת המשתמש.");
      }
    }
  };

  const handleSave = async (userData, isEditing) => {
    try {
      if (isEditing) {
        await InternalUser.update(editingUser.id, userData);
      } else {
        await InternalUser.create(userData);
      }
      setShowForm(false);
      setEditingUser(null);
      await loadUsers();
    } catch (error) {
      alert(`שגיאה בשמירת המשתמש: ${error.message}`);
    }
  };

  // הגנה ברמת הדף
  if (!hasPageAccess('UserManagement')) {
      return (
          <div className="p-8" dir="rtl">
              <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                      אין לך הרשאה לצפות בדף זה.
                  </AlertDescription>
              </Alert>
          </div>
      )
  }

  if (showForm) {
    return (
      <InternalUserForm
        user={editingUser}
        onSave={handleSave}
        onCancel={() => setShowForm(false)}
      />
    );
  }
  
  return (
    <div className="p-8 bg-gray-50/50 min-h-screen" dir="rtl">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg bg-teal-100 flex items-center justify-center">
                 <UsersIcon className="w-6 h-6 text-[var(--primary)]" />
              </div>
              <div>
                  <h1 className="text-3xl font-bold text-gray-900 font-heading">ניהול משתמשים</h1>
                  <p className="text-gray-600">הוספה, עריכה וניהול של משתמשי המערכת</p>
              </div>
          </div>
          <Button onClick={handleCreate} className="bg-[var(--primary)] hover:bg-[var(--primary)]/90">
            <Plus className="w-4 h-4 ml-2" />
            משתמש חדש
          </Button>
        </div>

        {error && (
            <Alert variant="destructive" className="mb-4">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
            </Alert>
        )}

        <Card className="shadow-md border-0">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>שם מלא</TableHead>
                  <TableHead>שם משתמש</TableHead>
                  <TableHead>תפקיד</TableHead>
                  <TableHead>סטטוס</TableHead>
                  <TableHead>התחברות אחרונה</TableHead>
                  <TableHead>פעולות</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan="6" className="text-center h-24">טוען...</TableCell></TableRow>
                ) : (
                  users.map((user) => (
                    <TableRow key={user.id} className="hover:bg-gray-50">
                      <TableCell className="font-medium">{user.full_name}</TableCell>
                      <TableCell>{user.username}</TableCell>
                      <TableCell><Badge variant={user.role === 'admin' ? 'destructive' : 'secondary'}>{user.role}</Badge></TableCell>
                      <TableCell><Badge className={user.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>{user.is_active ? 'פעיל' : 'לא פעיל'}</Badge></TableCell>
                      <TableCell>{safeFormat(user.last_login)}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(user)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600" onClick={() => handleDelete(user.id, user.full_name)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
