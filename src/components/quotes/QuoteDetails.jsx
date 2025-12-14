
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, Edit, Users, Calendar, MapPin, Hotel, Sparkles, Plane, FileText, CheckCircle, ChevronDown, Car } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { format, isValid, parseISO, differenceInDays } from "date-fns";
import { he } from "date-fns/locale";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useAuth } from '../auth/AuthProvider';

const safeFormat = (dateInput, formatStr = 'dd/MM/yyyy') => {
    if (!dateInput) return 'לא הוגדר';
    try {
        const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
        return isValid(date) ? format(date, formatStr, { locale: he }) : 'תאריך לא תקין';
    } catch (error) {
        return 'תאריך לא תקין';
    }
};

const formatPrice = (price) => `฿${price?.toLocaleString() || '0'}`;

const calculateNights = (checkIn, checkOut) => {
    if (!checkIn || !checkOut) return 0;
    try {
        const checkInDate = parseISO(checkIn);
        const checkOutDate = parseISO(checkOut);
        return isValid(checkInDate) && isValid(checkOutDate) ? differenceInDays(checkOutDate, checkInDate) : 0;
    } catch (error) {
        return 0;
    }
};

const calculateHotelTotal = (hotel, nights) => {
    if (!hotel || !nights) return 0;
    try {
        let basePrice = (hotel.price_per_night || 0) * nights * (hotel.number_of_rooms || 1);
        let extrasPrice = 0;
        if (hotel.extras) {
            const { extra_bed_adult, extra_bed_child, child_sharing_bed, connecting_rooms, late_checkout } = hotel.extras;
            extrasPrice += (extra_bed_adult?.quantity || 0) * (extra_bed_adult?.price || 0) * nights;
            extrasPrice += (extra_bed_child?.quantity || 0) * (extra_bed_child?.price || 0) * nights;
            extrasPrice += (child_sharing_bed?.quantity || 0) * (child_sharing_bed?.price || 0) * nights;
            extrasPrice += (connecting_rooms?.quantity || 0) * (connecting_rooms?.price || 0);
            if (late_checkout?.enabled) extrasPrice += (late_checkout?.price || 0);
        }
        return basePrice + extrasPrice;
    } catch (error) {
        console.error("Error calculating hotel total:", error);
        return 0;
    }
};

// גלריית תמונות מתקדמת
const ImageGallery = ({ images, altText }) => {
    const [currentImageIndex, setCurrentImageIndex] = React.useState(0);
    const [isModalOpen, setIsModalOpen] = React.useState(false);
    
    if (!images || images.length === 0) return null;
    
    const nextImage = () => {
        setCurrentImageIndex((prev) => (prev + 1) % images.length);
    };
    
    const prevImage = () => {
        setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length);
    };
    
    return (
        <div className="mb-4">
            <div className="relative">
                <img 
                    src={images[0]} 
                    alt={altText} 
                    className="w-full h-48 object-cover rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => setIsModalOpen(true)}
                    onError={(e) => { e.target.style.display = 'none'; }}
                />
                {images.length > 1 && (
                    <div className="absolute bottom-2 right-2 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-sm">
                        +{images.length - 1} תמונות נוספות
                    </div>
                )}
            </div>
            
            {/* מודל גלריה */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center">
                    <div className="relative max-w-4xl max-h-4xl w-full h-full flex items-center justify-center p-4">
                        <button 
                            onClick={() => setIsModalOpen(false)}
                            className="absolute top-4 right-4 text-white text-2xl z-10 hover:bg-white hover:bg-opacity-20 w-10 h-10 rounded-full flex items-center justify-center"
                        >
                            ×
                        </button>
                        
                        {images.length > 1 && (
                            <>
                                <button 
                                    onClick={prevImage}
                                    className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white text-3xl hover:bg-white hover:bg-opacity-20 w-12 h-12 rounded-full flex items-center justify-center"
                                >
                                    ‹
                                </button>
                                <button 
                                    onClick={nextImage}
                                    className="absolute right-4 top-1/2 transform -translate-y-1/2 text-white text-3xl hover:bg-white hover:bg-opacity-20 w-12 h-12 rounded-full flex items-center justify-center"
                                >
                                    ›
                                </button>
                            </>
                        )}
                        
                        <img 
                            src={images[currentImageIndex]} 
                            alt={`${altText} - תמונה ${currentImageIndex + 1}`}
                            className="max-w-full max-h-full object-contain"
                        />
                        
                        {images.length > 1 && (
                            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 text-white text-sm">
                                {currentImageIndex + 1} / {images.length}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default function QuoteDetails({ quote, onBack, onEdit, hotels = [] }) {
    const { user } = useAuth();
    
    if (!quote) return null;
    
    const isSummary = quote.quote_type === 'summary';

    return (
        <div className="p-4 md:p-8 bg-gradient-to-br from-gray-50 to-blue-50 min-h-screen" dir="rtl">
            <div className="max-w-4xl mx-auto">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                    <div>
                        {user && (
                            <Button variant="ghost" onClick={onBack} className="mb-2">
                                <ArrowRight className="w-4 h-4 ml-2" />
                                חזור לרשימה
                            </Button>
                        )}
                        <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                            הצעת מחיר #{quote.quote_number} 
                            {isSummary && <Badge className="mr-2 bg-amber-100 text-amber-800">סיכום</Badge>}
                        </h1>
                        <p className="text-gray-600 mt-2">מוגש על ידי: {quote.assigned_agent || 'ThaiTravel Pro'}</p>
                    </div>
                    {user && (
                        <Button onClick={() => onEdit(quote)} className="w-full md:w-auto">
                            <Edit className="w-4 h-4 ml-2" />
                            ערוך הצעה
                        </Button>
                    )}
                </div>

                <Card className="mb-6 shadow-lg border-0">
                    <CardHeader className="bg-gradient-to-l from-blue-600 to-teal-600 text-white rounded-t-lg">
                        <CardTitle className="text-xl">פרטי הנסיעה</CardTitle>
                        <CardDescription className="text-blue-100">{quote.client_name}</CardDescription>
                    </CardHeader>
                    <CardContent className="p-6 bg-white">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="flex items-center gap-2">
                                <Users className="w-5 h-5 text-blue-600" />
                                <div>
                                    <p className="text-sm text-gray-500">מספר אורחים</p>
                                    <p className="font-semibold">{quote.number_of_guests} אורחים</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-blue-600" />
                                <div>
                                    <p className="text-sm text-gray-500">תאריכי נסיעה</p>
                                    <p className="font-semibold text-sm">{safeFormat(quote.travel_dates?.check_in)} - {safeFormat(quote.travel_dates?.check_out)}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <FileText className="w-5 h-5 text-blue-600" />
                                <div>
                                    <p className="text-sm text-gray-500">סטטוס הצעה</p>
                                    <p className="font-semibold">{quote.status === 'draft' ? 'טיוטה' : quote.status === 'sent' ? 'נשלח' : 'מוכן'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <MapPin className="w-5 h-5 text-blue-600" />
                                <div>
                                    <p className="text-sm text-gray-500">יעדים</p>
                                    <p className="font-semibold">{quote.destinations?.length || 0} יעדים</p>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <div className="space-y-6">
                {quote.destinations?.map((dest, index) => {
                    const nights = calculateNights(dest.check_in, dest.check_out);
                    return (
                        <Collapsible key={index} className="border-0 rounded-xl overflow-hidden bg-white shadow-xl" defaultOpen>
                            <CollapsibleTrigger className="w-full bg-gradient-to-l from-teal-500 to-blue-600 hover:from-teal-600 hover:to-blue-700 p-6 text-white transition-all duration-300 flex justify-between items-center group">
                                <div className="flex items-center gap-4">
                                    <div className="bg-white bg-opacity-20 p-3 rounded-full">
                                        <MapPin className="w-6 h-6" /> 
                                    </div>
                                    <div className="text-right">
                                        <h2 className="text-2xl font-bold">{dest.destination_name}</h2>
                                        <div className="flex items-center gap-4 mt-2 text-sm text-blue-100">
                                            <span>{safeFormat(dest.check_in, 'dd/MM')} - {safeFormat(dest.check_out, 'dd/MM')}</span>
                                            <span>•</span>
                                            <span>{nights} לילות</span>
                                        </div>
                                    </div>
                                </div>
                                <ChevronDown className="w-6 h-6 transition-transform duration-300 group-data-[state=open]:rotate-180" />
                            </CollapsibleTrigger>
                            <CollapsibleContent className="p-6 space-y-6 bg-gray-50">
                                {/* מלונות */}
                                {dest.hotels?.length > 0 && (
                                    <div>
                                        <h3 className="text-xl font-bold mb-4 flex items-center gap-3 text-gray-800">
                                            <div className="bg-green-100 p-2 rounded-lg">
                                                <Hotel className="w-5 h-5 text-green-600" />
                                            </div>
                                            מלונות נבחרים
                                        </h3>
                                        {dest.hotels?.filter(hotel => hotel.is_selected).map((hotel, hIndex) => {
                                            const hotelDetails = hotels.find(h => h.id === hotel.hotel_id);
                                            const allImages = [
                                                hotel.image_url,
                                                ...(hotelDetails?.image_urls || [])
                                            ].filter(Boolean);
                                            
                                            return (
                                                <Card key={hIndex} className="mb-4 border-0 shadow-lg overflow-hidden">
                                                    <CardContent className="p-6">
                                                        <div className="flex flex-col lg:flex-row gap-6">
                                                            <div className="lg:w-1/3">
                                                                <ImageGallery 
                                                                    images={allImages} 
                                                                    altText={hotel.hotel_name} 
                                                                />
                                                            </div>
                                                            <div className="lg:w-2/3">
                                                                <div className="flex justify-between items-start mb-4">
                                                                    <div>
                                                                        <h4 className="text-xl font-bold text-gray-900">{hotel.hotel_name}</h4>
                                                                        <p className="text-gray-600 mt-1">
                                                                            כמות: {hotel.number_of_rooms} חדרי {hotel.room_type}
                                                                        </p>
                                                                    </div>
                                                                    <Badge className="bg-green-100 text-green-800 px-3 py-1">
                                                                        <CheckCircle className="w-4 h-4 mr-1" />
                                                                        נבחר
                                                                    </Badge>
                                                                </div>
                                                                
                                                                {hotelDetails?.description && (
                                                                    <p className="text-gray-600 mb-4 leading-relaxed">{hotelDetails.description}</p>
                                                                )}
                                                                
                                                                <div className="bg-blue-50 p-4 rounded-lg">
                                                                    <div className="flex justify-between items-center mb-2">
                                                                        <span className="text-gray-600">מחיר ללילה (לחדר):</span>
                                                                        <span className="font-semibold text-blue-600">{formatPrice(hotel.price_per_night)}</span>
                                                                    </div>
                                                                    <div className="flex justify-between items-center mb-2">
                                                                        <span className="text-gray-600">מספר לילות:</span>
                                                                        <span className="font-semibold">{nights} לילות</span>
                                                                    </div>
                                                                    <div className="border-t pt-2">
                                                                        <div className="flex justify-between items-center">
                                                                            <span className="text-lg font-bold text-gray-800">סה"כ לינה:</span>
                                                                            <span className="text-xl font-bold text-green-600">
                                                                                {formatPrice(calculateHotelTotal(hotel, nights))}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                
                                                                {/* תוספות */}
                                                                {hotel.extras && (Object.values(hotel.extras).some(extra => 
                                                                    (extra.quantity && extra.quantity > 0) || extra.enabled
                                                                )) && (
                                                                    <div className="mt-4">
                                                                        <h5 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                                                                            <span className="bg-yellow-100 w-2 h-2 rounded-full"></span>
                                                                            תוספות:
                                                                        </h5>
                                                                        <div className="space-y-2 text-sm text-gray-600">
                                                                            {hotel.extras.extra_bed_adult?.quantity > 0 && (
                                                                                <p>• כמות: {hotel.extras.extra_bed_adult.quantity} מיטות נוספות למבוגרים</p>
                                                                            )}
                                                                            {hotel.extras.extra_bed_child?.quantity > 0 && (
                                                                                <p>• כמות: {hotel.extras.extra_bed_child.quantity} מיטות נוספות לילדים</p>
                                                                            )}
                                                                            {hotel.extras.child_sharing_bed?.quantity > 0 && (
                                                                                <p>• כמות: {hotel.extras.child_sharing_bed.quantity} ילדים חולקים מיטה</p>
                                                                            )}
                                                                            {hotel.extras.late_checkout?.enabled && (
                                                                                <p>• צ'ק אאוט מאוחר</p>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* אטרקציות */}
                                {dest.attractions?.length > 0 && (
                                    <div>
                                        <h3 className="text-xl font-bold mb-4 flex items-center gap-3 text-gray-800">
                                            <div className="bg-amber-100 p-2 rounded-lg">
                                                <Sparkles className="w-5 h-5 text-amber-600" />
                                            </div>
                                            אטרקציות וטיולים
                                        </h3>
                                        <div className="grid gap-4">
                                            {dest.attractions.map((attraction, aIndex) => {
                                                const participants = typeof attraction.participants === 'object' && attraction.participants !== null ? attraction.participants : { adults: 0, children: 0, infants: 0 };
                                                const totalParticipants = (participants.adults || 0) + (participants.children || 0) + (participants.infants || 0);
                                                const totalAttractionPrice = (attraction.price_per_adult || 0) * (participants.adults || 0) + 
                                                                            (attraction.price_per_child || 0) * (participants.children || 0) +
                                                                            (attraction.price_per_infant || 0) * (participants.infants || 0);

                                                return (
                                                    <Card key={aIndex} className="border-0 shadow-md">
                                                        <CardContent className="p-4">
                                                            <div className="flex justify-between items-center">
                                                                <div>
                                                                    <h4 className="font-bold text-lg">{attraction.attraction_name}</h4>
                                                                    <p className="text-gray-600">כמות: {totalParticipants} משתתפים</p>
                                                                </div>
                                                                <div className="text-left">
                                                                    <p className="text-sm text-gray-500">סה"כ</p>
                                                                    <p className="text-xl font-bold text-amber-600">
                                                                        {formatPrice(totalAttractionPrice)}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </CardContent>
                                                    </Card>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {/* טיסות */}
                                {dest.flights?.length > 0 && (
                                    <div>
                                        <h3 className="text-xl font-bold mb-4 flex items-center gap-3 text-gray-800">
                                            <div className="bg-purple-100 p-2 rounded-lg">
                                                <Plane className="w-5 h-5 text-purple-600" />
                                            </div>
                                            טיסות
                                        </h3>
                                        <div className="grid gap-4">
                                            {dest.flights.map((flight, fIndex) => {
                                                const passengers = typeof flight.passengers === 'object' && flight.passengers !== null ? flight.passengers : { adults: 0, children: 0, infants: 0 };
                                                const totalPassengers = (passengers.adults || 0) + (passengers.children || 0) + (passengers.infants || 0);
                                                const totalFlightPrice = (flight.price_per_adult || 0) * (passengers.adults || 0) + 
                                                                       (flight.price_per_child || 0) * (passengers.children || 0) + 
                                                                       (flight.price_per_infant || 0) * (passengers.infants || 0);

                                                return (
                                                    <Card key={fIndex} className="border-0 shadow-md">
                                                        <CardContent className="p-4">
                                                            <div className="flex justify-between items-center">
                                                                <div>
                                                                    <h4 className="font-bold text-lg">{flight.airline} {flight.flight_number}</h4>
                                                                    <p className="text-gray-600">{flight.route} • כמות: {totalPassengers} נוסעים</p>
                                                                    <p className="text-sm text-gray-500">תאריך: {safeFormat(flight.date)}</p>
                                                                </div>
                                                                <div className="text-left">
                                                                    <p className="text-sm text-gray-500">סה"כ</p>
                                                                    <p className="text-xl font-bold text-purple-600">
                                                                        {formatPrice(totalFlightPrice)}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </CardContent>
                                                    </Card>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                                
                                {/* **הוספת הצגת הסעות** */}
                                {dest.transfers?.length > 0 && (
                                    <div>
                                        <h3 className="text-xl font-bold mb-4 flex items-center gap-3 text-gray-800">
                                            <div className="bg-sky-100 p-2 rounded-lg">
                                                <Car className="w-5 h-5 text-sky-600" />
                                            </div>
                                            הסעות
                                        </h3>
                                        <div className="grid gap-4">
                                            {dest.transfers.map((transfer, tIndex) => (
                                                <Card key={tIndex} className="border-0 shadow-md">
                                                    <CardContent className="p-4">
                                                        <div className="flex justify-between items-center">
                                                            <div>
                                                                <h4 className="font-bold text-lg">{transfer.route}</h4>
                                                                <p className="text-gray-600">{transfer.vehicle_type}</p>
                                                                <p className="text-sm text-gray-500">תאריך: {safeFormat(transfer.date)}</p>
                                                            </div>
                                                            <div className="text-left">
                                                                <p className="text-sm text-gray-500">סה"כ</p>
                                                                <p className="text-xl font-bold text-sky-600">
                                                                    {formatPrice(transfer.price)}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </CollapsibleContent>
                        </Collapsible>
                    );
                })}
                </div>

                {isSummary && (
                    <Card className="mt-8 bg-gradient-to-r from-green-50 to-blue-50 border-0 shadow-2xl">
                        <CardContent className="pt-6">
                            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                                <div className="text-center md:text-right">
                                    <h3 className="text-2xl md:text-3xl font-bold text-gray-900">סה"כ הצעת מחיר</h3>
                                    <p className="text-gray-600 mt-1">כולל כל השירותים הנבחרים</p>
                                </div>
                                <div className="text-3xl md:text-5xl font-bold text-green-600 bg-white px-6 py-3 rounded-lg shadow-lg">
                                    {formatPrice(quote.total_price)}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {quote.notes && (
                    <Card className="mt-6 border-0 shadow-lg">
                        <CardHeader className="bg-gradient-to-l from-gray-100 to-gray-200">
                            <CardTitle className="text-gray-800">הערות והנחיות</CardTitle>
                        </CardHeader>
                        <CardContent className="p-6 bg-white">
                            <p className="whitespace-pre-wrap leading-relaxed text-gray-700">{quote.notes}</p>
                        </CardContent>
                    </Card>
                )}

                <Card className="mt-6 border-0 shadow-lg bg-gradient-to-l from-blue-50 to-teal-50">
                    <CardContent className="p-6 text-center">
                        <p className="text-gray-600 mb-2">הצעת מחיר זו הוכנה במיוחד עבורכם על ידי:</p>
                        <p className="text-xl font-bold text-blue-600">ThaiTravel Pro</p>
                        <p className="text-sm text-gray-500 mt-1">מומחים בנסיעות לתאילנד</p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
