
export const isPublic = false;

import React, { useState, useEffect } from "react";
import { InternalAuth } from "@/api/entities/InternalAuth";
import { User } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Edit, Trash2, Users as UsersIcon, Shield, ShieldOff, Key } from "lucide-react";
import InternalUserForm from "../components/management/InternalUserForm";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function InternalUserManagement() {
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const user = await User.me();
      setCurrentUser(user);
      
      const usersData = await InternalAuth.list('-created_date');
      setUsers(usersData);
    } catch (error) {
      console.error("Error loading data:", error);
    }
    setIsLoading(false);
  };

  const handleCreate = () => {
    setEditingUser(null);
    setShowForm(true);
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    setShowForm(true);
  };

  const handleDelete = async (userId) => {
    if (window.confirm("האם אתה בטוח שברצונך למחוק את המשתמש? פעולה זו לא ניתנת לביטול.")) {
      try {
        await InternalAuth.delete(userId);
        loadData();
      } catch (error) {
        console.error("Error deleting user:", error);
        alert("שגיאה במחיקת המשתמש.");
      }
    }
  };

  const toggleUserStatus = async (user) => {
    try {
      await InternalAuth.update(user.id, { 
        is_active: !user.is_active,
        is_locked: user.is_active ? true : false 
      });
      loadData();
    } catch (error) {
      console.error("Error updating user status:", error);
    }
  };

  const resetFailedLogins = async (userId) => {
    try {
      await InternalAuth.update(userId, { 
        failed_attempts: 0,
        is_locked: false 
      });
      loadData();
    } catch (error) {
      console.error("Error resetting failed logins:", error);
    }
  };

  const handleSave = async (userData) => {
    try {
      if (editingUser) {
        const { password, ...updateData } = userData;
        if (password) {
          const encoder = new TextEncoder();
          const data = encoder.encode(password);
          const hash = await crypto.subtle.digest('SHA-256', data);
          updateData.password_hash = Array.from(new Uint8Array(hash))
            .map(b => b.toString(16).padStart(2, '0')).join('');
        }
        await InternalAuth.update(editingUser.id, updateData);
      } else {
        const encoder = new TextEncoder();
        const data = encoder.encode(userData.password);
        const hash = await crypto.subtle.digest('SHA-256', data);
        const newUser = {
          ...userData,
          password_hash: Array.from(new Uint8Array(hash))
            .map(b => b.toString(16).padStart(2, '0')).join(''),
          google_user_id: "", // Will be set when user logs in
          is_active: true,
          two_factor_enabled: false,
          failed_attempts: 0,
          is_locked: false
        };
        delete newUser.password;
        await InternalAuth.create(newUser);
      }
      setShowForm(false);
      setEditingUser(null);
      loadData();
    } catch (error) {
      console.error("Error saving user:", error);
      alert(`שגיאה בשמירת המשתמש: ${error.message}`);
    }
  };

  if (currentUser?.role !== 'admin') {
    return (
      <div className="p-8" dir="rtl">
        <Alert className="bg-red-50 border-red-200">
          <AlertDescription className="text-red-700">
            אין לך הרשאה לצפות בעמוד זה.
          </AlertDescription>
        </Alert>
      </div>
    );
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
    <div className="p-8 bg-gray-50 min-h-screen" dir="rtl">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
              <div className="bg-purple-100 p-3 rounded-lg">
                <UsersIcon className="w-8 h-8 text-purple-600" />
              </div>
              <div>
                  <h1 className="text-3xl font-bold text-gray-900">ניהול משתמשים פנימיים</h1>
                  <p className="text-gray-600">הוסף, ערוך ונהל פרטי התחברות לסוכנים</p>
              </div>
          </div>
          <Button onClick={handleCreate} className="bg-purple-600 hover:bg-purple-700">
            <Plus className="w-4 h-4 ml-2" />
            הוסף משתמש
          </Button>
        </div>

        <Card className="shadow-md border-0">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>שם משתמש</TableHead>
                  <TableHead>שם מלא</TableHead>
                  <TableHead>תפקיד</TableHead>
                  <TableHead>סטטוס</TableHead>
                  <TableHead>2FA</TableHead>
                  <TableHead>קישור לגוגל</TableHead>
                  <TableHead>התחברות אחרונה</TableHead>
                  <TableHead>פעולות</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan="8" className="text-center h-24">טוען משתמשים...</TableCell></TableRow>
                ) : (
                  users.map((user) => (
                    <TableRow key={user.id} className="hover:bg-gray-50">
                      <TableCell className="font-medium">{user.username}</TableCell>
                      <TableCell>{user.full_name}</TableCell>
                      <TableCell>
                        <Badge variant={user.role === 'admin' ? 'destructive' : user.role === 'manager' ? 'default' : 'secondary'}>
                          {user.role === 'admin' ? 'מנהל' : user.role === 'manager' ? 'מנהל' : 'סוכן'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                         <div className="flex items-center gap-2">
                           <Badge className={`${user.is_active && !user.is_locked ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                             {user.is_active && !user.is_locked ? 'פעיל' : user.is_locked ? 'נעול' : 'לא פעיל'}
                           </Badge>
                           {user.failed_attempts > 0 && (
                             <Badge className="bg-yellow-100 text-yellow-800">
                               {user.failed_attempts} נסיונות
                             </Badge>
                           )}
                         </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={user.two_factor_enabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                          {user.two_factor_enabled ? '✓' : '✗'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={user.google_user_id ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'}>
                          {user.google_user_id ? 'מחובר' : 'לא מחובר'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {user.last_login ? new Date(user.last_login).toLocaleString('he-IL') : 'אף פעם'}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(user)} title="ערוך">
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => toggleUserStatus(user)}
                            className={user.is_active ? 'text-red-500 hover:text-red-600' : 'text-green-500 hover:text-green-600'}
                            title={user.is_active ? 'השבת' : 'הפעל'}
                          >
                            {user.is_active ? <ShieldOff className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                          </Button>
                          {user.failed_attempts > 0 && (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={() => resetFailedLogins(user.id)}
                              className="text-blue-500 hover:text-blue-600"
                              title="אפס נסיונות כושלים"
                            >
                              <Key className="w-4 h-4" />
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600" onClick={() => handleDelete(user.id)} title="מחק">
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
