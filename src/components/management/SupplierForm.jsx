import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowRight, Save } from 'lucide-react';
import { useLanguage } from '../language/LanguageProvider';

export default function SupplierForm({ supplier, onSave, onCancel }) {
  const { t, isRTL } = useLanguage();
  const [formData, setFormData] = useState({
    name: supplier?.name || '',
    type: supplier?.type || 'hotel_chain',
    contact_person: supplier?.contact_person || '',
    email: supplier?.email || '',
    phone: supplier?.phone || '',
    address: supplier?.address || '',
    bank_details: supplier?.bank_details || {
      bank_name: '',
      branch_number: '',
      account_number: ''
    },
    is_active: supplier?.is_active !== undefined ? supplier.is_active : true
  });

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleBankDetailsChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      bank_details: {
        ...prev.bank_details,
        [field]: value
      }
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <div className="p-6 bg-gradient-to-br from-gray-50 to-blue-50 min-h-screen" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="max-w-4xl mx-auto">
        <Button variant="ghost" onClick={onCancel} className="mb-4">
          <ArrowRight className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
          {t('back')}
        </Button>

        <Card className="shadow-lg">
          <CardHeader className="bg-gradient-to-r from-[var(--primary)] to-teal-700 text-white">
            <CardTitle className="text-white">
              {supplier ? t('editSupplier') : t('addSupplier')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className={isRTL ? 'text-right' : 'text-left'}>{t('supplierName')} *</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    required
                    className={isRTL ? 'text-right' : 'text-left'}
                  />
                </div>
                
                <div>
                  <Label className={isRTL ? 'text-right' : 'text-left'}>{t('supplierType')} *</Label>
                  <Select value={formData.type} onValueChange={(value) => handleChange('type', value)}>
                    <SelectTrigger className={isRTL ? 'text-right' : 'text-left'}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hotel_chain">{t('hotelChain')}</SelectItem>
                      <SelectItem value="tour_operator">{t('tourOperator')}</SelectItem>
                      <SelectItem value="transport_company">{t('transportCompany')}</SelectItem>
                      <SelectItem value="airline">{t('airline')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className={isRTL ? 'text-right' : 'text-left'}>{t('contactPerson')}</Label>
                  <Input
                    value={formData.contact_person}
                    onChange={(e) => handleChange('contact_person', e.target.value)}
                    className={isRTL ? 'text-right' : 'text-left'}
                  />
                </div>
                
                <div>
                  <Label className={isRTL ? 'text-right' : 'text-left'}>{t('email')} *</Label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    required
                    className={isRTL ? 'text-right' : 'text-left'}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className={isRTL ? 'text-right' : 'text-left'}>{t('phone')}</Label>
                  <Input
                    value={formData.phone}
                    onChange={(e) => handleChange('phone', e.target.value)}
                    className={isRTL ? 'text-right' : 'text-left'}
                  />
                </div>
                
                <div>
                  <Label className={isRTL ? 'text-right' : 'text-left'}>{t('address')}</Label>
                  <Input
                    value={formData.address}
                    onChange={(e) => handleChange('address', e.target.value)}
                    className={isRTL ? 'text-right' : 'text-left'}
                  />
                </div>
              </div>

              <div className="border-t pt-4 mt-4">
                <h3 className={`text-lg font-semibold mb-4 ${isRTL ? 'text-right' : 'text-left'}`}>
                  {t('bankDetails')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label className={isRTL ? 'text-right' : 'text-left'}>{t('bankName')}</Label>
                    <Input
                      value={formData.bank_details.bank_name}
                      onChange={(e) => handleBankDetailsChange('bank_name', e.target.value)}
                      className={isRTL ? 'text-right' : 'text-left'}
                    />
                  </div>
                  
                  <div>
                    <Label className={isRTL ? 'text-right' : 'text-left'}>{t('branchNumber')}</Label>
                    <Input
                      value={formData.bank_details.branch_number}
                      onChange={(e) => handleBankDetailsChange('branch_number', e.target.value)}
                      className={isRTL ? 'text-right' : 'text-left'}
                    />
                  </div>
                  
                  <div>
                    <Label className={isRTL ? 'text-right' : 'text-left'}>{t('accountNumber')}</Label>
                    <Input
                      value={formData.bank_details.account_number}
                      onChange={(e) => handleBankDetailsChange('account_number', e.target.value)}
                      className={isRTL ? 'text-right' : 'text-left'}
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                  <Save className={`w-4 h-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                  {supplier ? t('updateSupplier') : t('createSupplier')}
                </Button>
                <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
                  {t('cancel')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}