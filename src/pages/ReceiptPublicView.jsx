export const isPublic = true;

import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Loader2 } from 'lucide-react';
import ReceiptView from '../components/accounting/ReceiptView';

export default function ReceiptPublicView() {
    const [payment, setPayment] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [autoPrint, setAutoPrint] = useState(false);

    useEffect(() => {
        const fetchPayment = async () => {
            try {
                const urlParams = new URLSearchParams(window.location.search);
                const paymentId = urlParams.get('id');
                const shouldAutoPrint = urlParams.get('autoPrint') === 'true';
                
                setAutoPrint(shouldAutoPrint);

                if (!paymentId) {
                    setError('לא נמצא מזהה תשלום');
                    setIsLoading(false);
                    return;
                }

                const paymentData = await base44.entities.Payment.filter({ id: paymentId });
                
                if (!paymentData || paymentData.length === 0) {
                    setError('קבלה לא נמצאה');
                    setIsLoading(false);
                    return;
                }

                setPayment(paymentData[0]);
            } catch (err) {
                console.error('Error fetching payment:', err);
                setError('שגיאה בטעינת הקבלה');
            } finally {
                setIsLoading(false);
            }
        };

        fetchPayment();
    }, []);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <Loader2 className="h-12 w-12 animate-spin text-green-600" />
            </div>
        );
    }

    if (error || !payment) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-red-600 mb-2">שגיאה</h2>
                    <p className="text-gray-600">{error || 'קבלה לא נמצאה'}</p>
                </div>
            </div>
        );
    }

    return <ReceiptView payment={payment} autoPrint={autoPrint} />;
}