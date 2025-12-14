export const isPublic = false;

import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Plus, Edit, Trash2, Loader2, Building2, Search } from 'lucide-react';
import { useLanguage } from '../components/language/LanguageProvider';
import SupplierForm from '../components/management/SupplierForm';

export default function SupplierManagement() {
  const { t, isRTL } = useLanguage();
  const [suppliers, setSuppliers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  const loadSuppliers = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await base44.entities.Supplier.list();
      setSuppliers(data || []);
    } catch (err) {
      console.error('Error loading suppliers:', err);
      setError(t('errorLoadingData'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const handleCreate = () => {
    setEditingSupplier(null);
    setShowForm(true);
  };

  const handleEdit = (supplier) => {
    setEditingSupplier(supplier);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('confirmDelete'))) return;
    
    try {
      await base44.entities.Supplier.delete(id);
      loadSuppliers();
      alert(t('supplierDeletedSuccessfully'));
    } catch (err) {
      console.error('Error deleting supplier:', err);
      alert(t('errorDeletingSupplier'));
    }
  };

  const handleSave = async (supplierData) => {
    try {
      if (editingSupplier) {
        await base44.entities.Supplier.update(editingSupplier.id, supplierData);
        alert(t('supplierUpdatedSuccessfully'));
      } else {
        await base44.entities.Supplier.create(supplierData);
        alert(t('supplierCreatedSuccessfully'));
      }
      setShowForm(false);
      setEditingSupplier(null);
      loadSuppliers();
    } catch (err) {
      console.error('Error saving supplier:', err);
      alert(t('errorSavingSupplier'));
    }
  };

  if (showForm) {
    return (
      <SupplierForm
        supplier={editingSupplier}
        onSave={handleSave}
        onCancel={() => {
          setShowForm(false);
          setEditingSupplier(null);
        }}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-12 w-12 animate-spin text-[var(--primary)]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
        <p className="text-red-500 mb-4">{error}</p>
        <Button onClick={loadSuppliers}>{t('tryAgain')}</Button>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gradient-to-br from-gray-50 to-blue-50 min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-7xl mx-auto">
        <div className={`flex justify-between items-center mb-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
          <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
            <Building2 className="w-8 h-8 text-[var(--primary)]" />
            <div className={isRTL ? 'text-right' : 'text-left'}>
              <h1 className="text-3xl font-bold text-gray-900">{t('supplierManagement')}</h1>
              <p className="text-gray-600">{t('manageSupplierDatabase')}</p>
            </div>
          </div>
          <Button onClick={handleCreate} className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700">
            <Plus className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
            {t('addSupplier')}
          </Button>
        </div>

        <Card className="shadow-lg">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>{t('suppliersList')} ({suppliers.length})</CardTitle>
              <div className="relative w-64">
                <Search className={`absolute ${isRTL ? 'right-3' : 'left-3'} top-3 h-4 w-4 text-gray-400`} />
                <Input
                  placeholder={t('search')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`${isRTL ? 'pr-10' : 'pl-10'}`}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {suppliers.length === 0 ? (
              <div className="text-center py-12">
                <Building2 className="w-16 h-16 mx-auto text-gray-300 mb-4" />
                <p className="text-gray-500">{t('noSuppliersYet')}</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('supplierName')}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('type')}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('contactPerson')}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('email')}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('phone')}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{t('actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {suppliers.filter(supplier => 
                    supplier.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    supplier.contact_person?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    supplier.email?.toLowerCase().includes(searchTerm.toLowerCase())
                  ).map((supplier) => (
                    <TableRow key={supplier.id}>
                      <TableCell className={`font-medium ${isRTL ? 'text-right' : 'text-left'}`}>{supplier.name}</TableCell>
                      <TableCell className={isRTL ? 'text-right' : 'text-left'}>{supplier.type}</TableCell>
                      <TableCell className={isRTL ? 'text-right' : 'text-left'}>{supplier.contact_person || '-'}</TableCell>
                      <TableCell className={isRTL ? 'text-right' : 'text-left'}>{supplier.email}</TableCell>
                      <TableCell className={isRTL ? 'text-right' : 'text-left'}>{supplier.phone || '-'}</TableCell>
                      <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(supplier)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(supplier.id)}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}