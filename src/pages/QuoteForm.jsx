export const isPublic = false;

import React, { useState, useEffect } from 'react';
import { Quote } from '@/api/entities';
import { Destination } from '@/api/entities';
import { Hotel } from '@/api/entities';
import { Attraction } from '@/api/entities';
import { Flight } from '@/api/entities';
import QuoteForm from '../components/quotes/QuoteForm';
import { useAuth } from '../components/auth/AuthProvider';

export default function QuoteFormPage() {
    const { user } = useAuth();
    const [quote, setQuote] = useState(null);
    const [destinations, setDestinations] = useState([]);
    const [hotels, setHotels] = useState([]);
    const [attractions, setAttractions] = useState([]);
    const [flights, setFlights] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const quoteId = urlParams.get('id');
        
        loadData(quoteId);
    }, []);

    const loadData = async (quoteId) => {
        setIsLoading(true);
        try {
            const [destinationsData, hotelsData, attractionsData, flightsData] = await Promise.all([
                Destination.list(),
                Hotel.list(),
                Attraction.list(),
                Flight.list()
            ]);

            setDestinations(destinationsData);
            setHotels(hotelsData);
            setAttractions(attractionsData);
            setFlights(flightsData);

            if (quoteId) {
                const quoteData = await Quote.get(quoteId);
                setQuote(quoteData);
            }
        } catch (error) {
            console.error("Error loading data:", error);
        }
        setIsLoading(false);
    };

    const handleSave = async (quoteData) => {
        try {
            console.log('🚀 SAVING QUOTE DATA:', JSON.stringify(quoteData, null, 2));
            console.log('🏨 Hotels with allocations:', quoteData.destinations?.map(d => ({
              destination: d.destination_name,
              hotels: d.hotels?.map(h => ({
                name: h.hotel_name,
                has_allocations: !!h.group_allocations,
                allocations_count: h.group_allocations?.length || 0,
                allocations: h.group_allocations
              }))
            })));
            
            if (quote) {
                await Quote.update(quote.id, quoteData);
            } else {
                const newQuote = {
                    ...quoteData,
                    quote_number: `QC-${Date.now()}`,
                    assigned_agent: user?.full_name || user?.username
                };
                console.log('📦 Creating new quote:', JSON.stringify(newQuote, null, 2));
                await Quote.create(newQuote);
            }
            
            // חזרה לדף הצעות המחיר
            window.location.href = '/Quotes';
        } catch (error) {
            console.error("Error saving quote:", error);
            alert('שגיאה בשמירת הצעת המחיר');
        }
    };

    const handleCancel = () => {
        window.location.href = '/Quotes';
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    return (
        <QuoteForm 
            quote={quote}
            destinations={destinations}
            hotels={hotels}
            attractions={attractions}
            flights={flights}
            onSave={handleSave}
            onCancel={handleCancel}
        />
    );
}