export const isPublic = true;

import React, { useState, useEffect } from 'react';
import { Quote } from '@/api/entities';
import { Hotel as HotelEntity } from '@/api/entities';
import { Destination as DestinationEntity } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Calendar, Users, MapPin, DollarSign, ChevronDown, ChevronUp, Star, Phone, Mail, Plane, Car, Sparkles } from 'lucide-react';
import { format, parseISO, differenceInDays, isValid } from 'date-fns';
import { enUS } from 'date-fns/locale';

const safeFormat = (dateInput, formatStr = 'dd/MM/yyyy') => {
  if (!dateInput) return 'N/A';
  try {
    const date = typeof dateInput === 'string' ? parseISO(dateInput) : new Date(dateInput);
    return isValid(date) ? format(date, formatStr, { locale: enUS }) : 'N/A';
  } catch {
    return 'N/A';
  }
};

export default function QuotePublicView() {
  const [quote, setQuote] = useState(null);
  const [hotels, setHotels] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedHotels, setExpandedHotels] = useState({});
  const [expandedFlights, setExpandedFlights] = useState({});
  const [expandedTransfers, setExpandedTransfers] = useState({});
  const [expandedAttractions, setExpandedAttractions] = useState({});

  useEffect(() => {
    const loadQuote = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const quoteId = urlParams.get('id');

      if (!quoteId) {
        setError('Quote ID not provided');
        setIsLoading(false);
        return;
      }

      try {
        const quoteData = await Quote.get(quoteId).catch(async () => {
          const allQuotes = await Quote.list();
          return allQuotes.find((q) => q.id === quoteId);
        });

        if (!quoteData) {
          throw new Error('Quote not found');
        }

        const [hotelsData, destinationsData] = await Promise.all([
          HotelEntity.list(),
          DestinationEntity.list()
        ]);

        setQuote(quoteData);
        setHotels(hotelsData);
        setDestinations(destinationsData);
      } catch (err) {
        console.error('Error loading quote:', err);
        setError(`Error loading quote: ${err.message}`);
      } finally {
        setIsLoading(false);
      }
    };

    loadQuote();
  }, []);

  const toggleHotel = (destIndex, hotelIndex) => {
    const key = `${destIndex}-${hotelIndex}`;
    setExpandedHotels(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleFlight = (destIndex, flightIndex) => {
    const key = `${destIndex}-${flightIndex}`;
    setExpandedFlights(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleTransfer = (destIndex, transferIndex) => {
    const key = `${destIndex}-${transferIndex}`;
    setExpandedTransfers(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAttraction = (destIndex, attrIndex) => {
    const key = `${destIndex}-${attrIndex}`;
    setExpandedAttractions(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const getHotelDetails = (hotelId) => {
    return hotels.find(h => h.id === hotelId) || {};
  };

  const getDestinationDetails = (destId) => {
    return destinations.find(d => d.id === destId) || {};
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-12 h-12 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div className="flex flex-col items-center justify-center h-screen text-center p-4">
        <div className="text-red-500 text-6xl mb-4">⚠️</div>
        <h2 className="text-2xl font-bold mb-2">Error</h2>
        <p className="text-gray-600">{error || 'Quote not found'}</p>
      </div>
    );
  }

  // חישוב הרכב המשתתפים מ-participant_groups (המקור הנכון)
  const totalAdults = quote.participant_groups?.reduce((sum, group) => sum + (group.adults || 0), 0) || 0;
  const totalChildren = quote.participant_groups?.reduce((sum, group) => sum + (group.children || 0), 0) || 0;
  const totalInfants = quote.participant_groups?.reduce((sum, group) => sum + (group.infants || 0), 0) || 0;
  const totalGuests = totalAdults + totalChildren + totalInfants;

  const totalNights = quote.destinations?.reduce((sum, dest) => {
    if (dest.check_in && dest.check_out) {
      return sum + differenceInDays(new Date(dest.check_out), new Date(dest.check_in));
    }
    return sum;
  }, 0) || 0;

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700&display=swap');
        
        body {
          font-family: 'Heebo', sans-serif;
        }
      `}</style>

      <div className="max-w-4xl mx-auto">
        {/* Logo Header */}
        <div className="bg-white py-6 text-center border-b">
          <img 
            src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/68935222f9eb0c3b759d7080/dea9f7438_5aa646c7-38b6-40ff-9cf6-fec8c8405a4c.png" 
            alt="Thai Center Logo" 
            className="h-32 mx-auto"
          />
        </div>

        {/* Header */}
        <div className="bg-white border-b shadow-sm">
          <div className="p-6 text-center">
            <h1 className="text-3xl font-bold text-gray-800 mb-2">הצעת המחיר שלכם מוכנה</h1>
            <p className="text-gray-600">Thai Center - שער הכניסה שלכם לתאילנד</p>
            <p className="text-sm text-gray-500 mt-2">הצעה מספר: {quote.quote_number}</p>
          </div>
        </div>

        {/* Trip Summary */}
        <div className="bg-blue-50 p-6 border-b">
          <h2 className="text-xl font-semibold text-center mb-2">פרטי הטיול</h2>
          {quote.client_name && (
            <p className="text-center text-lg font-bold text-gray-700 mb-4">{quote.client_name}</p>
          )}
          <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
            <div className="bg-white p-4 rounded-lg text-center shadow-sm">
              <Users className="w-6 h-6 text-blue-600 mx-auto mb-2" />
              <div className="text-2xl font-bold">{totalGuests}</div>
              <div className="text-sm text-gray-600">נוסעים</div>
              <div className="text-xs text-gray-500 mt-1">
                {totalAdults > 0 && `${totalAdults} מבוגרים`}
                {totalChildren > 0 && `, ${totalChildren} ילדים`}
                {totalInfants > 0 && `, ${totalInfants} תינוקות`}
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg text-center shadow-sm">
              <Calendar className="w-6 h-6 text-purple-600 mx-auto mb-2" />
              <div className="text-2xl font-bold">{totalNights}</div>
              <div className="text-sm text-gray-600">לילות</div>
            </div>
          </div>
          {quote.travel_dates && (
            <div className="mt-4 text-center bg-white p-3 rounded-lg max-w-md mx-auto shadow-sm">
              <Calendar className="w-5 h-5 text-green-600 inline-block ml-2" />
              <span className="font-medium">
                {safeFormat(quote.travel_dates.check_in, 'dd/MM/yyyy')} - {safeFormat(quote.travel_dates.check_out, 'dd/MM/yyyy')}
              </span>
            </div>
          )}
        </div>

        {/* Destinations */}
        {quote.destinations?.map((destination, destIndex) => {
          const destDetails = getDestinationDetails(destination.destination_id);
          const destImage = destDetails.image_url || 'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?w=800';
          
          return (
            <div key={destIndex} className="mb-6">
              {/* Destination Header with Background Image */}
              <div 
                className="relative h-32 bg-cover bg-center flex items-center justify-center"
                style={{ backgroundImage: `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url(${destImage})` }}
              >
                <div className="text-center text-white">
                  <h2 className="text-3xl font-bold mb-1">{destination.destination_name}</h2>
                  <p className="text-sm">
                    {safeFormat(destination.check_in, 'dd/MM')} - {safeFormat(destination.check_out, 'dd/MM')} | 
                    {destination.guests && (
                      <>
                        {destination.guests.adults > 0 && `${destination.guests.adults} מבוגרים`}
                        {destination.guests.children > 0 && `, ${destination.guests.children} ילדים`}
                        {destination.guests.infants > 0 && `, ${destination.guests.infants} תינוקות`}
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Flights */}
              {destination.flights && destination.flights.length > 0 && (
                <div className="bg-white">
                  {destination.flights.map((flight, flightIndex) => {
                    const isExpanded = expandedFlights[`${destIndex}-${flightIndex}`];
                    
                    // חישוב סה"כ - אם יש group_allocations, השתמש בהם
                    const totalPrice = flight.group_allocations && flight.group_allocations.length > 0
                      ? flight.group_allocations.reduce((sum, allocation) => {
                          return sum + 
                            (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                            (allocation.children || 0) * (allocation.price_per_child || 0) +
                            (allocation.infants || 0) * (allocation.price_per_infant || 0);
                        }, 0)
                      : (flight.price_per_adult || 0) * (flight.passengers?.adults || 0) + 
                        (flight.price_per_child || 0) * (flight.passengers?.children || 0) + 
                        (flight.price_per_infant || 0) * (flight.passengers?.infants || 0);
                    
                    return (
                      <div key={flightIndex} className="border-b last:border-b-0">
                        <button
                          onClick={() => toggleFlight(destIndex, flightIndex)}
                          className="w-full relative h-24 bg-cover bg-center flex items-center justify-between px-6 hover:opacity-90 transition-opacity"
                          style={{ backgroundImage: `linear-gradient(rgba(30, 64, 175, 0.85), rgba(30, 64, 175, 0.85)), url(https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=800)` }}
                        >
                          <div className="text-right text-white flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Plane className="w-5 h-5" />
                              <h3 className="text-xl font-bold">{flight.airline}</h3>
                            </div>
                            <p className="text-sm opacity-90">{flight.route}</p>
                          </div>
                          <div className="text-white text-left">
                            <div className="text-2xl font-bold">฿{totalPrice.toLocaleString()}</div>
                            <div className="text-xs">סה"כ</div>
                          </div>
                          <div className="mr-4">
                            {isExpanded ? <ChevronUp className="w-8 h-8 text-white" /> : <ChevronDown className="w-8 h-8 text-white" />}
                          </div>
                        </button>
                        
                        {isExpanded && (
                          <div className="p-6 bg-blue-50">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center text-sm mb-4">
                              <div>
                                <p className="text-gray-600">מספר טיסה</p>
                                <p className="font-bold text-lg">{flight.flight_number || '-'}</p>
                              </div>
                              <div>
                                <p className="text-gray-600">תאריך</p>
                                <p className="font-bold text-lg">{safeFormat(flight.date, 'dd/MM/yyyy')}</p>
                              </div>
                              <div>
                                <p className="text-gray-600">המראה</p>
                                <p className="font-bold text-lg">{flight.departure_time || '-'}</p>
                              </div>
                              <div>
                                <p className="text-gray-600">נחיתה</p>
                                <p className="font-bold text-lg">{flight.arrival_time || '-'}</p>
                              </div>
                            </div>
                            
                            {/* פירוט לפי הרכבים */}
                            {flight.group_allocations && flight.group_allocations.length > 0 ? (
                              <div className="space-y-3">
                                <h6 className="font-semibold text-sm text-gray-700">פירוט נוסעים לפי הרכבים:</h6>
                                {flight.group_allocations.map((allocation, gIdx) => {
                                  const allocationTotal = 
                                    (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                                    (allocation.children || 0) * (allocation.price_per_child || 0) +
                                    (allocation.infants || 0) * (allocation.price_per_infant || 0);
                                  
                                  return (
                                    <div key={gIdx} className="bg-white p-3 rounded-lg border border-blue-200">
                                      <div className="flex justify-between items-start">
                                        <div>
                                          <p className="font-bold text-blue-800">{allocation.group_name || `הרכב ${gIdx + 1}`}</p>
                                          <div className="text-sm text-gray-600 mt-1">
                                            {allocation.adults > 0 && `${allocation.adults} מבוגרים (฿${(allocation.price_per_adult || 0).toLocaleString()})`}
                                            {allocation.children > 0 && ` | ${allocation.children} ילדים (฿${(allocation.price_per_child || 0).toLocaleString()})`}
                                            {allocation.infants > 0 && ` | ${allocation.infants} תינוקות (฿${(allocation.price_per_infant || 0).toLocaleString()})`}
                                          </div>
                                        </div>
                                        <div className="text-left">
                                          <p className="text-xs text-gray-500">סה"כ</p>
                                          <p className="text-lg font-bold text-blue-600">฿{allocationTotal.toLocaleString()}</p>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              // Fallback למבנה ישן
                              flight.passengers && (
                                <div className="mt-4 pt-4 border-t text-center">
                                  <p className="text-sm text-gray-600">
                                    {flight.passengers.adults > 0 && `${flight.passengers.adults} מבוגרים (฿${(flight.price_per_adult || 0).toLocaleString()} לאדם)`}
                                    {flight.passengers.children > 0 && ` | ${flight.passengers.children} ילדים (฿${(flight.price_per_child || 0).toLocaleString()} לאדם)`}
                                    {flight.passengers.infants > 0 && ` | ${flight.passengers.infants} תינוקות (฿${(flight.price_per_infant || 0).toLocaleString()} לאדם)`}
                                  </p>
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Transfers */}
              {destination.transfers && destination.transfers.length > 0 && (
                <div className="bg-white">
                  {destination.transfers.map((transfer, transferIndex) => {
                    const isExpanded = expandedTransfers[`${destIndex}-${transferIndex}`];
                    
                    // חישוב סה"כ - אם יש group_allocations, השתמש בהם
                    const totalPrice = transfer.group_allocations && transfer.group_allocations.length > 0
                      ? transfer.group_allocations.reduce((sum, allocation) => sum + (allocation.price_per_group || 0), 0)
                      : (transfer.price || 0);
                    
                    return (
                      <div key={transferIndex} className="border-b last:border-b-0">
                        <button
                          onClick={() => toggleTransfer(destIndex, transferIndex)}
                          className="w-full relative h-24 bg-cover bg-center flex items-center justify-between px-6 hover:opacity-90 transition-opacity"
                          style={{ backgroundImage: `linear-gradient(rgba(22, 101, 52, 0.85), rgba(22, 101, 52, 0.85)), url(https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=800)` }}
                        >
                          <div className="text-right text-white flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Car className="w-5 h-5" />
                              <h3 className="text-xl font-bold">הסעה</h3>
                            </div>
                            <p className="text-sm opacity-90">{transfer.route}</p>
                          </div>
                          <div className="text-white text-left">
                            <div className="text-2xl font-bold">฿{totalPrice.toLocaleString()}</div>
                            <div className="text-xs">סה"כ</div>
                          </div>
                          <div className="mr-4">
                            {isExpanded ? <ChevronUp className="w-8 h-8 text-white" /> : <ChevronDown className="w-8 h-8 text-white" />}
                          </div>
                        </button>
                        
                        {isExpanded && (
                          <div className="p-6 bg-green-50">
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-center text-sm mb-4">
                              <div>
                                <p className="text-gray-600">מסלול</p>
                                <p className="font-bold text-lg">{transfer.route}</p>
                              </div>
                              <div>
                                <p className="text-gray-600">סוג רכב</p>
                                <p className="font-bold text-lg">{transfer.vehicle_type || '-'}</p>
                              </div>
                              <div>
                                <p className="text-gray-600">תאריך</p>
                                <p className="font-bold text-lg">{safeFormat(transfer.date, 'dd/MM/yyyy')}</p>
                              </div>
                            </div>
                            
                            {/* פירוט לפי הרכבים */}
                            {transfer.group_allocations && transfer.group_allocations.length > 0 ? (
                              <div className="space-y-3">
                                <h6 className="font-semibold text-sm text-gray-700">פירוט נוסעים לפי הרכבים:</h6>
                                {transfer.group_allocations.map((allocation, gIdx) => (
                                  <div key={gIdx} className="bg-white p-3 rounded-lg border border-green-200">
                                    <div className="flex justify-between items-start">
                                      <div>
                                        <p className="font-bold text-green-800">{allocation.group_name || `הרכב ${gIdx + 1}`}</p>
                                        <div className="text-sm text-gray-600 mt-1">
                                          {allocation.adults > 0 && `${allocation.adults} מבוגרים`}
                                          {allocation.children > 0 && ` | ${allocation.children} ילדים`}
                                          {allocation.infants > 0 && ` | ${allocation.infants} תינוקות`}
                                        </div>
                                      </div>
                                      <div className="text-left">
                                        <p className="text-xs text-gray-500">סה"כ</p>
                                        <p className="text-lg font-bold text-green-600">฿{(allocation.price_per_group || 0).toLocaleString()}</p>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              // Fallback למבנה ישן
                              transfer.notes && (
                                <div className="mt-4 pt-4 border-t text-center">
                                  <p className="text-sm text-gray-600">{transfer.notes}</p>
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Attractions */}
              {destination.attractions && destination.attractions.length > 0 && (
                <div className="bg-white">
                  {destination.attractions.map((attraction, attrIndex) => {
                    const isExpanded = expandedAttractions[`${destIndex}-${attrIndex}`];
                    
                    // חישוב סה"כ - אם יש group_allocations, השתמש בהם
                    const totalPrice = attraction.group_allocations && attraction.group_allocations.length > 0
                      ? attraction.group_allocations.reduce((sum, allocation) => {
                          return sum + 
                            (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                            (allocation.children || 0) * (allocation.price_per_child || 0) +
                            (allocation.infants || 0) * (allocation.price_per_infant || 0);
                        }, 0)
                      : (attraction.price_per_adult || 0) * (attraction.participants?.adults || 0) + 
                        (attraction.price_per_child || 0) * (attraction.participants?.children || 0) + 
                        (attraction.price_per_infant || 0) * (attraction.participants?.infants || 0);
                    
                    return (
                      <div key={attrIndex} className="border-b last:border-b-0">
                        <button
                          onClick={() => toggleAttraction(destIndex, attrIndex)}
                          className="w-full relative h-24 bg-cover bg-center flex items-center justify-between px-6 hover:opacity-90 transition-opacity"
                          style={{ backgroundImage: `linear-gradient(rgba(126, 34, 206, 0.85), rgba(126, 34, 206, 0.85)), url(https://images.unsplash.com/photo-1528181304800-259b08848526?w=800)` }}
                        >
                          <div className="text-right text-white flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <Sparkles className="w-5 h-5" />
                              <h3 className="text-xl font-bold">{attraction.attraction_name}</h3>
                            </div>
                            {attraction.date && <p className="text-sm opacity-90">{safeFormat(attraction.date, 'dd/MM/yyyy')}</p>}
                          </div>
                          <div className="text-white text-left">
                            <div className="text-2xl font-bold">฿{totalPrice.toLocaleString()}</div>
                            <div className="text-xs">סה"כ</div>
                          </div>
                          <div className="mr-4">
                            {isExpanded ? <ChevronUp className="w-8 h-8 text-white" /> : <ChevronDown className="w-8 h-8 text-white" />}
                          </div>
                        </button>
                        
                        {isExpanded && (
                          <div className="p-6 bg-purple-50">
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-center text-sm mb-4">
                              <div>
                                <p className="text-gray-600">שם האטרקציה</p>
                                <p className="font-bold text-lg">{attraction.attraction_name}</p>
                              </div>
                              <div>
                                <p className="text-gray-600">תאריך</p>
                                <p className="font-bold text-lg">{safeFormat(attraction.date, 'dd/MM/yyyy')}</p>
                              </div>
                              <div>
                                <p className="text-gray-600">סה"כ</p>
                                <p className="font-bold text-lg text-purple-600">฿{totalPrice.toLocaleString()}</p>
                              </div>
                            </div>
                            
                            {attraction.description && (
                              <div className="mb-4 pb-4 border-b text-center">
                                <p className="text-sm text-gray-700">{attraction.description}</p>
                              </div>
                            )}
                            
                            {/* פירוט לפי הרכבים */}
                            {attraction.group_allocations && attraction.group_allocations.length > 0 ? (
                              <div className="space-y-3">
                                <h6 className="font-semibold text-sm text-gray-700">פירוט משתתפים לפי הרכבים:</h6>
                                {attraction.group_allocations.map((allocation, gIdx) => {
                                  const allocationTotal = 
                                    (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                                    (allocation.children || 0) * (allocation.price_per_child || 0) +
                                    (allocation.infants || 0) * (allocation.price_per_infant || 0);
                                  
                                  return (
                                    <div key={gIdx} className="bg-white p-3 rounded-lg border border-purple-200">
                                      <div className="flex justify-between items-start">
                                        <div>
                                          <p className="font-bold text-purple-800">{allocation.group_name || `הרכב ${gIdx + 1}`}</p>
                                          <div className="text-sm text-gray-600 mt-1">
                                            {allocation.adults > 0 && `${allocation.adults} מבוגרים (฿${(allocation.price_per_adult || 0).toLocaleString()})`}
                                            {allocation.children > 0 && ` | ${allocation.children} ילדים (฿${(allocation.price_per_child || 0).toLocaleString()})`}
                                            {allocation.infants > 0 && ` | ${allocation.infants} תינוקות (฿${(allocation.price_per_infant || 0).toLocaleString()})`}
                                          </div>
                                        </div>
                                        <div className="text-left">
                                          <p className="text-xs text-gray-500">סה"כ</p>
                                          <p className="text-lg font-bold text-purple-600">฿{allocationTotal.toLocaleString()}</p>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              // Fallback למבנה ישן
                              attraction.participants && (
                                <div className="mt-4 pt-4 border-t text-center">
                                  <p className="text-sm text-gray-600">
                                    {attraction.participants.adults > 0 && `${attraction.participants.adults} מבוגרים (฿${(attraction.price_per_adult || 0).toLocaleString()} לאדם)`}
                                    {attraction.participants.children > 0 && ` | ${attraction.participants.children} ילדים (฿${(attraction.price_per_child || 0).toLocaleString()} לאדם)`}
                                    {attraction.participants.infants > 0 && ` | ${attraction.participants.infants} תינוקות (฿${(attraction.price_per_infant || 0).toLocaleString()} לאדם)`}
                                  </p>
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Hotels */}
              <div className="bg-white">
                {destination.hotels?.filter(h => h.is_selected).map((hotel, hotelIndex) => {
                  const hotelDetails = getHotelDetails(hotel.hotel_id);
                  const hotelImage = hotelDetails.image_urls?.[0] || 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800';
                  const isExpanded = expandedHotels[`${destIndex}-${hotelIndex}`];
                  const nights = differenceInDays(new Date(destination.check_out), new Date(destination.check_in));

                  console.log('🏨 Hotel data:', {
                    hotel_name: hotel.hotel_name,
                    has_group_allocations: !!hotel.group_allocations,
                    group_allocations_count: hotel.group_allocations?.length || 0,
                    group_allocations: hotel.group_allocations,
                    participant_groups: quote.participant_groups
                  });

                  return (
                    <div key={hotelIndex} className="border-b last:border-b-0">
                      {/* Hotel Header - Clickable */}
                      <button
                        onClick={() => toggleHotel(destIndex, hotelIndex)}
                        className="w-full relative h-24 bg-cover bg-center flex items-center justify-between px-6 hover:opacity-90 transition-opacity"
                        style={{ backgroundImage: `linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.5)), url(${hotelImage})` }}
                      >
                        <div className="text-right text-white flex-1">
                          <h3 className="text-xl font-bold mb-1">{hotel.hotel_name}</h3>
                          {hotelDetails.star_rating && (
                            <div className="flex items-center gap-1">
                              {[...Array(hotelDetails.star_rating)].map((_, i) => (
                                <Star key={i} className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="mr-4">
                          {isExpanded ? (
                            <ChevronUp className="w-8 h-8 text-white" />
                          ) : (
                            <ChevronDown className="w-8 h-8 text-white" />
                          )}
                        </div>
                      </button>

                      {/* Hotel Details - Expandable */}
                      {isExpanded && (
                        <div className="p-6 bg-gray-50">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Hotel Images */}
                            {hotelDetails.image_urls && hotelDetails.image_urls.length > 0 && (
                              <div className="space-y-2">
                                <h4 className="font-semibold text-sm text-gray-700 mb-2">תמונות המלון</h4>
                                <div className="grid grid-cols-2 gap-2">
                                  {hotelDetails.image_urls.slice(0, 4).map((img, idx) => (
                                    <img key={idx} src={img} alt={`${hotel.hotel_name} ${idx + 1}`} className="w-full h-24 object-cover rounded-lg" />
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Hotel Info */}
                            <div>
                              <h4 className="font-semibold text-sm text-gray-700 mb-2">פרטי המלון</h4>
                              {hotelDetails.description && (
                                <p className="text-sm text-gray-600 mb-3">{hotelDetails.description}</p>
                              )}
                              
                              {hotelDetails.amenities && hotelDetails.amenities.length > 0 && (
                                <div className="mb-3">
                                  <p className="text-xs font-semibold text-gray-700 mb-1">שירותים:</p>
                                  <div className="flex flex-wrap gap-1">
                                    {hotelDetails.amenities.map((amenity, idx) => (
                                      <Badge key={idx} variant="secondary" className="text-xs">{amenity}</Badge>
                                    ))}
                                  </div>
                                </div>
                              )}

                              <div className="space-y-2 text-sm">
                                <div className="flex items-center gap-2">
                                  <MapPin className="w-4 h-4 text-gray-500" />
                                  <span>{hotelDetails.location || destination.destination_name}</span>
                                </div>
                                {hotelDetails.contact_info?.phone && (
                                  <div className="flex items-center gap-2">
                                    <Phone className="w-4 h-4 text-gray-500" />
                                    <span>{hotelDetails.contact_info.phone}</span>
                                  </div>
                                )}
                                {hotelDetails.contact_info?.email && (
                                  <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-gray-500" />
                                    <span>{hotelDetails.contact_info.email}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Booking Details - פירוט לפי הרכבים */}
                          <div className="space-y-3 mt-6">
                            {hotel.group_allocations && hotel.group_allocations.length > 0 ? (
                              <>
                                {hotel.group_allocations.map((allocation, gIdx) => {
                                  const allocationTotal = (() => {
                                    let total = (allocation.price_per_night || 0) * nights * (allocation.number_of_rooms || 1);
                                    if (allocation.extras) {
                                      total += (allocation.extras.extra_bed_adult?.quantity || 0) * (allocation.extras.extra_bed_adult?.price || 0) * nights;
                                      total += (allocation.extras.extra_bed_child?.quantity || 0) * (allocation.extras.extra_bed_child?.price || 0) * nights;
                                      total += (allocation.extras.child_sharing_bed?.quantity || 0) * (allocation.extras.child_sharing_bed?.price || 0) * nights;
                                      if (allocation.extras.late_checkout?.enabled) total += allocation.extras.late_checkout?.price || 0;
                                      if (allocation.extras.baby_crib?.enabled) total += allocation.extras.baby_crib?.price || 0;
                                    }
                                    return total;
                                  })();

                                  // מצא את פרטי ההרכב מה-participant_groups
                                  const groupInfo = quote.participant_groups?.find(g => g.id === allocation.group_id);

                                  console.log('🔍 Group allocation:', allocation, 'Group info:', groupInfo);

                                  return (
                                    <div key={gIdx} className="bg-gradient-to-l from-amber-50 to-orange-50 p-4 rounded-lg border-2 border-amber-200 shadow-sm">
                                      <div className="flex justify-between items-start gap-4">
                                        {/* עמודה ימין - פרטי החדר */}
                                        <div className="flex-1">
                                          <h5 className="text-lg font-bold text-gray-800 mb-2">{allocation.room_type}</h5>
                                          
                                          <div className="space-y-1 text-sm">
                                            {/* פנסיון */}
                                            <div className="flex items-center gap-2">
                                              <span className="text-gray-600">פנסיון:</span>
                                              <span className="font-semibold">{allocation.board_type || 'ארוחת בוקר'}</span>
                                            </div>
                                            
                                            {/* הרכב ותאריכים */}
                                            <div className="flex items-center gap-2">
                                              <span className="text-gray-600">הרכב ותאריכים:</span>
                                              <span className="font-semibold">
                                                {allocation.group_name || `הרכב ${gIdx + 1}`}
                                                {groupInfo && (
                                                  <span className="text-gray-600">
                                                    {` - מבוגרים:${groupInfo.adults || 0} `}
                                                    {groupInfo.children > 0 && `ילדים:${groupInfo.children} `}
                                                    {groupInfo.children > 0 && groupInfo.child_ages && groupInfo.child_ages.length > 0 && 
                                                      `(${groupInfo.child_ages.join(',')})`
                                                    }
                                                    {groupInfo.infants > 0 && ` תינוקות:${groupInfo.infants}`}
                                                  </span>
                                                )}
                                              </span>
                                            </div>
                                            
                                            {/* כמות חדרים */}
                                            <div className="flex items-center gap-2">
                                              <span className="text-gray-600">כמות חדרים:</span>
                                              <span className="font-semibold">{allocation.number_of_rooms}</span>
                                            </div>
                                            
                                            {/* תוספות */}
                                            {allocation.extras && Object.entries(allocation.extras).some(([key, value]) => value && (value.quantity > 0 || value.enabled)) && (
                                              <div className="mt-2 pt-2 border-t border-amber-200">
                                                <p className="font-semibold text-gray-700 mb-1">תוספת:</p>
                                                {allocation.extras.extra_bed_adult?.quantity > 0 && (
                                                  <div className="text-xs text-gray-600">
                                                    • מיטה נוספת למבוגר ללילה {allocation.extras.extra_bed_adult.quantity} (฿{allocation.extras.extra_bed_adult.price})
                                                  </div>
                                                )}
                                                {allocation.extras.extra_bed_child?.quantity > 0 && (
                                                  <div className="text-xs text-gray-600">
                                                    • מיטה נוספת לילד ללילה {allocation.extras.extra_bed_child.quantity} (฿{allocation.extras.extra_bed_child.price})
                                                  </div>
                                                )}
                                                {allocation.extras.child_sharing_bed?.quantity > 0 && (
                                                  <div className="text-xs text-gray-600">
                                                    • ילד חולק מיטה ללילה {allocation.extras.child_sharing_bed.quantity} (฿{allocation.extras.child_sharing_bed.price})
                                                  </div>
                                                )}
                                                {allocation.extras.late_checkout?.enabled && (
                                                  <div className="text-xs text-gray-600">
                                                    • צ'ק אאוט מאוחר (฿{allocation.extras.late_checkout.price})
                                                  </div>
                                                )}
                                                {allocation.extras.baby_crib?.enabled && (
                                                  <div className="text-xs text-gray-600">
                                                    • עריסה לתינוק {allocation.extras.baby_crib.price > 0 ? `(฿${allocation.extras.baby_crib.price})` : '(כלול)'}
                                                  </div>
                                                )}
                                              </div>
                                            )}
                                            
                                            {/* מחיר ללילה */}
                                            <div className="flex items-center gap-2 mt-2">
                                              <span className="text-gray-600">מחיר ללילה:</span>
                                              <span className="font-bold text-blue-600">฿{allocation.price_per_night?.toLocaleString()}</span>
                                            </div>
                                          </div>
                                        </div>
                                        
                                        {/* עמודה שמאל - מחיר לתשלום */}
                                        <div className="bg-amber-100 rounded-lg p-3 text-center min-w-[120px]">
                                          <p className="text-xs text-gray-600 mb-1">מחיר לתשלום</p>
                                          <p className="text-2xl font-bold text-orange-600">฿{allocationTotal.toLocaleString()}</p>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </>
                            ) : (
                              // Fallback למבנה ישן - הצג בעיצוב החדש
                              <div className="bg-gradient-to-l from-amber-50 to-orange-50 p-4 rounded-lg border-2 border-amber-200 shadow-sm">
                                <div className="flex justify-between items-start gap-4">
                                  {/* עמודה ימין - פרטי החדר */}
                                  <div className="flex-1">
                                    <h5 className="text-lg font-bold text-gray-800 mb-2">{hotel.room_type}</h5>
                                    
                                    <div className="space-y-1 text-sm">
                                      {/* פנסיון */}
                                      <div className="flex items-center gap-2">
                                        <span className="text-gray-600">פנסיון:</span>
                                        <span className="font-semibold">{hotel.board_type || 'ארוחת בוקר'}</span>
                                      </div>
                                      
                                      {/* הרכב ותאריכים */}
                                      <div className="flex items-center gap-2">
                                        <span className="text-gray-600">הרכב ותאריכים:</span>
                                        <span className="font-semibold">
                                          כל המשתתפים
                                          {destination.guests && (
                                            <span className="text-gray-600">
                                              {` - מבוגרים:${destination.guests.adults || 0} `}
                                              {destination.guests.children > 0 && `ילדים:${destination.guests.children} `}
                                              {destination.guests.infants > 0 && `תינוקות:${destination.guests.infants}`}
                                            </span>
                                          )}
                                        </span>
                                      </div>
                                      
                                      {/* כמות חדרים */}
                                      <div className="flex items-center gap-2">
                                        <span className="text-gray-600">כמות חדרים:</span>
                                        <span className="font-semibold">{hotel.number_of_rooms}</span>
                                      </div>
                                      
                                      {/* תוספות */}
                                      {hotel.extras && Object.entries(hotel.extras).some(([key, value]) => value && (value.quantity > 0 || value.enabled)) && (
                                        <div className="mt-2 pt-2 border-t border-amber-200">
                                          <p className="font-semibold text-gray-700 mb-1">תוספת:</p>
                                          {hotel.extras.extra_bed_adult?.quantity > 0 && (
                                            <div className="text-xs text-gray-600">
                                              • מיטה נוספת למבוגר ללילה {hotel.extras.extra_bed_adult.quantity} (฿{hotel.extras.extra_bed_adult.price})
                                            </div>
                                          )}
                                          {hotel.extras.extra_bed_child?.quantity > 0 && (
                                            <div className="text-xs text-gray-600">
                                              • מיטה נוספת לילד ללילה {hotel.extras.extra_bed_child.quantity} (฿{hotel.extras.extra_bed_child.price})
                                            </div>
                                          )}
                                          {hotel.extras.child_sharing_bed?.quantity > 0 && (
                                            <div className="text-xs text-gray-600">
                                              • ילד חולק מיטה ללילה {hotel.extras.child_sharing_bed.quantity} (฿{hotel.extras.child_sharing_bed.price})
                                            </div>
                                          )}
                                          {hotel.extras.late_checkout?.enabled && (
                                            <div className="text-xs text-gray-600">
                                              • צ'ק אאוט מאוחר (฿{hotel.extras.late_checkout.price})
                                            </div>
                                          )}
                                          {hotel.extras.baby_crib?.enabled && (
                                            <div className="text-xs text-gray-600">
                                              • עריסה לתינוק {hotel.extras.baby_crib.price > 0 ? `(฿${hotel.extras.baby_crib.price})` : '(כלול)'}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                      
                                      {/* מחיר ללילה */}
                                      <div className="flex items-center gap-2 mt-2">
                                        <span className="text-gray-600">מחיר ללילה:</span>
                                        <span className="font-bold text-blue-600">฿{hotel.price_per_night?.toLocaleString()}</span>
                                      </div>
                                    </div>
                                  </div>
                                  
                                  {/* עמודה שמאל - מחיר לתשלום */}
                                  <div className="bg-amber-100 rounded-lg p-3 text-center min-w-[120px]">
                                    <p className="text-xs text-gray-600 mb-1">מחיר לתשלום</p>
                                    <p className="text-2xl font-bold text-orange-600">
                                      ฿{(() => {
                                        let total = (hotel.price_per_night || 0) * nights * (hotel.number_of_rooms || 1);
                                        if (hotel.extras) {
                                          total += (hotel.extras.extra_bed_adult?.quantity || 0) * (hotel.extras.extra_bed_adult?.price || 0) * nights;
                                          total += (hotel.extras.extra_bed_child?.quantity || 0) * (hotel.extras.extra_bed_child?.price || 0) * nights;
                                          total += (hotel.extras.child_sharing_bed?.quantity || 0) * (hotel.extras.child_sharing_bed?.price || 0) * nights;
                                          if (hotel.extras.late_checkout?.enabled) total += hotel.extras.late_checkout?.price || 0;
                                          if (hotel.extras.baby_crib?.enabled) total += hotel.extras.baby_crib?.price || 0;
                                        }
                                        return total.toLocaleString();
                                      })()}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Agent Notes */}
                            {hotel.agent_notes && (
                              <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                                <p className="font-semibold text-sm mb-2">הערות חשובות:</p>
                                <p className="text-sm text-gray-700">{hotel.agent_notes}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Valid Until & Notes */}
          {(quote.valid_until || quote.notes) && (
            <div className="bg-blue-50 p-6 border-b">
              {quote.valid_until && (
                <div className="text-center mb-4">
                  <p className="text-lg font-semibold text-blue-800">
                    ⏰ הצעה זו בתוקף עד: {safeFormat(quote.valid_until, 'dd/MM/yyyy')}
                  </p>
                </div>
              )}
              {quote.notes && (
                <div className="bg-white p-4 rounded-lg border border-blue-200">
                  <p className="font-semibold text-blue-800 mb-2">הערות חשובות:</p>
                  <p className="text-gray-700 whitespace-pre-wrap">{quote.notes}</p>
                </div>
              )}
            </div>
          )}

          {/* Total Price - Only show if show_total_price is true */}
          {quote.show_total_price && (
            <div className="bg-gradient-to-r from-green-500 to-emerald-600 text-white p-8">
              <h2 className="text-2xl font-bold mb-4 text-center">מחיר כולל לחבילה</h2>
              
              {/* חישוב לפי הרכבים אם קיימים */}
              {(() => {
                const groupTotals = {};
                let overallTotal = 0;

                quote.destinations?.forEach(dest => {
                  const nights = dest.check_in && dest.check_out ? differenceInDays(new Date(dest.check_out), new Date(dest.check_in)) : 0;
                  
                  // Hotels with group_allocations
                  dest.hotels?.filter(h => h.is_selected).forEach(hotel => {
                    if (hotel.group_allocations && hotel.group_allocations.length > 0) {
                      hotel.group_allocations.forEach(allocation => {
                        let allocationTotal = (allocation.price_per_night || 0) * nights * (allocation.number_of_rooms || 1);
                        if (allocation.extras) {
                          allocationTotal += (allocation.extras.extra_bed_adult?.quantity || 0) * (allocation.extras.extra_bed_adult?.price || 0) * nights;
                          allocationTotal += (allocation.extras.extra_bed_child?.quantity || 0) * (allocation.extras.extra_bed_child?.price || 0) * nights;
                          allocationTotal += (allocation.extras.child_sharing_bed?.quantity || 0) * (allocation.extras.child_sharing_bed?.price || 0) * nights;
                          if (allocation.extras.late_checkout?.enabled) allocationTotal += allocation.extras.late_checkout?.price || 0;
                          if (allocation.extras.baby_crib?.enabled) allocationTotal += allocation.extras.baby_crib?.price || 0;
                        }
                        
                        const groupKey = allocation.group_name || allocation.group_id || 'default';
                        groupTotals[groupKey] = (groupTotals[groupKey] || 0) + allocationTotal;
                        overallTotal += allocationTotal;
                      });
                    } else {
                      // Fallback for old structure
                      let hotelTotal = (hotel.price_per_night || 0) * nights * (hotel.number_of_rooms || 1);
                      if (hotel.extras) {
                        hotelTotal += (hotel.extras.extra_bed_adult?.quantity || 0) * (hotel.extras.extra_bed_adult?.price || 0) * nights;
                        hotelTotal += (hotel.extras.extra_bed_child?.quantity || 0) * (hotel.extras.extra_bed_child?.price || 0) * nights;
                        hotelTotal += (hotel.extras.child_sharing_bed?.quantity || 0) * (hotel.extras.child_sharing_bed?.price || 0) * nights;
                        if (hotel.extras.late_checkout?.enabled) hotelTotal += hotel.extras.late_checkout?.price || 0;
                        if (hotel.extras.baby_crib?.enabled) hotelTotal += hotel.extras.baby_crib?.price || 0;
                      }
                      overallTotal += hotelTotal;
                    }
                  });
                  
                  // Flights - עם תמיכה ב-group_allocations
                  dest.flights?.forEach(flight => {
                    if (flight.group_allocations && flight.group_allocations.length > 0) {
                      flight.group_allocations.forEach(allocation => {
                        const allocationTotal = 
                          (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                          (allocation.children || 0) * (allocation.price_per_child || 0) +
                          (allocation.infants || 0) * (allocation.price_per_infant || 0);
                        overallTotal += allocationTotal;
                        
                        const groupKey = allocation.group_name || allocation.group_id || 'default';
                        groupTotals[groupKey] = (groupTotals[groupKey] || 0) + allocationTotal;
                      });
                    } else {
                      // Fallback למבנה ישן
                      const flightCost = (flight.price_per_adult || 0) * (flight.passengers?.adults || 0) +
                                        (flight.price_per_child || 0) * (flight.passengers?.children || 0) +
                                        (flight.price_per_infant || 0) * (flight.passengers?.infants || 0);
                      overallTotal += flightCost;
                    }
                  });
                  
                  // Transfers - עם תמיכה ב-group_allocations
                  dest.transfers?.forEach(transfer => {
                    if (transfer.group_allocations && transfer.group_allocations.length > 0) {
                      transfer.group_allocations.forEach(allocation => {
                        const allocationTotal = allocation.price_per_group || 0;
                        overallTotal += allocationTotal;
                        
                        const groupKey = allocation.group_name || allocation.group_id || 'default';
                        groupTotals[groupKey] = (groupTotals[groupKey] || 0) + allocationTotal;
                      });
                    } else {
                      // Fallback למבנה ישן
                      overallTotal += transfer.price || 0;
                    }
                  });
                  
                  // Attractions - עם תמיכה ב-group_allocations
                  dest.attractions?.forEach(attraction => {
                    if (attraction.group_allocations && attraction.group_allocations.length > 0) {
                      attraction.group_allocations.forEach(allocation => {
                        const allocationTotal = 
                          (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                          (allocation.children || 0) * (allocation.price_per_child || 0) +
                          (allocation.infants || 0) * (allocation.price_per_infant || 0);
                        overallTotal += allocationTotal;
                        
                        const groupKey = allocation.group_name || allocation.group_id || 'default';
                        groupTotals[groupKey] = (groupTotals[groupKey] || 0) + allocationTotal;
                      });
                    } else {
                      // Fallback למבנה ישן
                      const attractionCost = (attraction.price_per_adult || 0) * (attraction.participants?.adults || 0) +
                                            (attraction.price_per_child || 0) * (attraction.participants?.children || 0) +
                                            (attraction.price_per_infant || 0) * (attraction.participants?.infants || 0);
                      overallTotal += attractionCost;
                    }
                  });
                });

                return (
                  <div>
                    {/* אם יש פירוט לפי הרכבים */}
                    {Object.keys(groupTotals).length > 0 && (
                      <div className="mb-6 bg-white bg-opacity-20 p-4 rounded-lg">
                        <h3 className="text-lg font-bold mb-3">פירוט לפי הרכבים:</h3>
                        <div className="space-y-2">
                          {Object.entries(groupTotals).map(([groupName, total]) => (
                            <div key={groupName} className="flex justify-between items-center text-lg">
                              <span>{groupName}</span>
                              <span className="font-bold">฿{total.toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {/* סה"כ כללי */}
                    <div className="flex items-center justify-center gap-3">
                      <div className="text-5xl font-bold">฿{overallTotal.toLocaleString()}</div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

        {/* Contact */}
        <div className="bg-white p-8 text-center border-t">
          <h3 className="text-xl font-bold mb-4">צור קשר</h3>
          <p className="text-lg mb-2 flex items-center justify-center gap-2">
            <span>info@thaicenter.com</span>
            <Mail className="w-5 h-5 text-pink-500" />
          </p>
          <p className="text-lg mb-2 flex items-center justify-center gap-2" dir="ltr">
            <Phone className="w-5 h-5 text-pink-500" />
            <span>+66 123 456 789</span>
          </p>
          <p className="text-sm text-gray-600 mt-4">Thai Center - חוויית היופי של תאילנד</p>
        </div>
      </div>
    </div>
  );
}