import React, { useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { ArrowRight, Printer } from 'lucide-react';

export default function ReceiptView({ payment, autoPrint = false, onBack }) {
    useEffect(() => {
        if (autoPrint) {
            const timer = setTimeout(() => {
                window.print();
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [autoPrint]);

    const currencySymbols = {
        THB: '฿',
        ILS: '₪',
        USD: '$'
    };

    const paymentMethodLabels = {
        bank_transfer: 'Bank Transfer',
        credit_card: 'Credit Card',
        cash: 'Cash',
        check: 'Check'
    };

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <style>{`
                @media print {
                    body { 
                        margin: 0;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    @page { 
                        margin: 15mm;
                        size: A4 portrait;
                    }
                    .no-print {
                        display: none !important;
                    }
                    .print-content {
                        background: white !important;
                    }
                }
                
                @media screen {
                    .print-instructions {
                        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    }
                }
            `}</style>

            {/* Print Instructions - Only on screen */}
            <div className="no-print print-instructions text-white p-6 shadow-lg">
                <div className="max-w-4xl mx-auto">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-2xl font-bold mb-2">📄 How to Download as PDF?</h2>
                            <div className="space-y-2 text-sm">
                                <p>🖨️ <strong>Windows:</strong> Press Ctrl+P or click "Print" button below</p>
                                <p>🖨️ <strong>Mac:</strong> Press Cmd+P or click "Print" button below</p>
                                <p>💾 Select <strong>"Microsoft Print to PDF"</strong> or <strong>"Save as PDF"</strong></p>
                                <p>✅ Click "Save" and choose where to save the file</p>
                            </div>
                        </div>
                        <div className="flex flex-col gap-3">
                            {onBack && (
                                <Button onClick={onBack} variant="outline" className="bg-white text-purple-700 hover:bg-gray-100">
                                    <ArrowRight className="w-4 h-4 mr-2" />
                                    Back to List
                                </Button>
                            )}
                            <Button onClick={handlePrint} className="bg-white text-purple-700 hover:bg-gray-100">
                                <Printer className="w-4 h-4 mr-2" />
                                Print / Save as PDF
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Receipt Content */}
            <div className="max-w-4xl mx-auto p-8 print-content">
                <div className="bg-white rounded-lg shadow-xl p-8">
                    {/* Company Logo & Header */}
                    <div className="text-center mb-8 border-b-2 border-gray-300 pb-6">
                        <div className="flex justify-center mb-4">
                            <img 
                                src="https://via.placeholder.com/200x80/0D4740/FFFFFF?text=Thai+Center" 
                                alt="Thai Center Logo" 
                                className="h-20"
                            />
                        </div>
                        <h1 className="text-4xl font-bold text-gray-800 mb-2">Thai Center</h1>
                        <p className="text-lg text-gray-600">Your Gateway to Thailand</p>
                        <div className="mt-4 text-sm text-gray-600">
                            <p>📧 info@thaicenter.com | 📞 +66 123 456 789</p>
                        </div>
                    </div>

                    <div className="text-center mb-8">
                        <h2 className="text-3xl font-bold text-green-700">PAYMENT RECEIPT</h2>
                        <p className="text-lg text-gray-600 mt-2">Receipt Number: {payment.payment_number}</p>
                    </div>

                    <div className="border-2 border-gray-300 rounded-lg p-6 mb-6">
                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <p className="text-sm text-gray-600 mb-1">Client Name:</p>
                                <p className="text-xl font-semibold">{payment.client_name}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-600 mb-1">Payment Date:</p>
                                <p className="text-xl font-semibold">
                                    {format(parseISO(payment.payment_date), 'dd/MM/yyyy')}
                                </p>
                            </div>
                            {payment.booking_number && (
                                <div>
                                    <p className="text-sm text-gray-600 mb-1">Booking Number:</p>
                                    <p className="text-xl font-semibold">{payment.booking_number}</p>
                                </div>
                            )}
                            <div>
                                <p className="text-sm text-gray-600 mb-1">Payment Method:</p>
                                <p className="text-xl font-semibold">{paymentMethodLabels[payment.payment_method]}</p>
                            </div>
                            {payment.reference_number && (
                                <div>
                                    <p className="text-sm text-gray-600 mb-1">Reference Number:</p>
                                    <p className="text-xl font-semibold">{payment.reference_number}</p>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="bg-green-50 border-2 border-green-500 rounded-lg p-8 text-center mb-6">
                        <p className="text-lg text-gray-700 mb-2">Amount Received:</p>
                        <p className="text-5xl font-bold text-green-700">
                            {currencySymbols[payment.currency]}{payment.amount?.toLocaleString()}
                        </p>
                        <p className="text-sm text-gray-600 mt-2">
                            {payment.currency === 'THB' ? 'Thai Baht' : payment.currency === 'ILS' ? 'Israeli Shekels' : 'US Dollars'}
                        </p>
                    </div>

                    {payment.notes && (
                        <div className="border border-gray-300 rounded-lg p-4 mb-6">
                            <p className="text-sm text-gray-600 mb-1">Notes:</p>
                            <p className="text-gray-800">{payment.notes}</p>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-8 mt-12 pt-6 border-t border-gray-300">
                        <div className="text-center">
                            <p className="text-sm text-gray-600 mb-1">Received By:</p>
                            <p className="font-semibold text-lg">{payment.received_by}</p>
                            <div className="mt-4 border-t border-gray-400 w-48 mx-auto"></div>
                            <p className="text-xs text-gray-500 mt-1">Signature</p>
                        </div>
                        <div className="text-center">
                            <p className="text-sm text-gray-600 mb-1">Issue Date:</p>
                            <p className="font-semibold text-lg">
                                {format(parseISO(payment.created_date), 'dd/MM/yyyy HH:mm')}
                            </p>
                        </div>
                    </div>

                    <div className="text-center mt-12 pt-6 border-t border-gray-200">
                        <p className="text-sm text-gray-500">Thank you for choosing Thai Center</p>
                        <p className="text-xs text-gray-400 mt-2">This receipt is electronically issued and valid without signature and stamp</p>
                    </div>
                </div>
            </div>
        </div>
    );
}