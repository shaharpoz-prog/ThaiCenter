import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, ArrowRight, Plus, Trash2, Save, Hotel as HotelIcon, Users, MapPin, Star, Search, ChevronDown, Plane, Sparkles, X, Car, Baby, User as UserIcon, Users as UsersIcon, Edit, ExternalLink } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { format, differenceInDays, addDays, isValid, parseISO } from "date-fns";
import { he } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { HotelPricing } from '@/api/entities';
import { Destination } from '@/api/entities';
import { Hotel } from '@/api/entities';
import { Attraction } from '@/api/entities';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { RefreshCw } from "lucide-react";
import { calculatePriceWithDiscounts, findBestPricing } from '../pricing/PricingCalculator';


export default function QuoteForm({ quote, onSave, onCancel }) {
  // **תיקון מלא להתמודדות עם הצעות קיימות**
  const initializeFormData = (existingQuote) => {
    if (!existingQuote) {
      return {
        client_name: "",
        client_email: "",
        client_phone: "",
        participant_groups: [{ id: `group-${Date.now()}`, name: '', adults: 2, children: 0, infants: 0, child_ages: [] }],
        destinations: [],
        notes: "",
        valid_until: null,
        status: "draft"
      };
    }

    // אם זה הצעה קיימת, נוודא שיש participant_groups
    let participantGroups = existingQuote.participant_groups || [];
    if (!Array.isArray(participantGroups) || participantGroups.length === 0) {
      const totalGuests = existingQuote.number_of_guests || 2;
      participantGroups = [{
        id: `group-${Date.now()}`,
        name: '',
        adults: Math.max(1, totalGuests - 1),
        children: Math.max(0, totalGuests > 2 ? 1 : 0),
        infants: 0,
        child_ages: []
      }];
    }

    // **תיקון קריטי: נקה נתונים שגויים ביעדים**
    const cleanDestinations = (existingQuote.destinations || []).map((dest) => ({
      ...dest,
      hotels: (dest.hotels || []).map((hotel) => {
        // אם יש group_allocations קיימים - עדכן אותם עם שמות עדכניים מ-participantGroups
        if (hotel.group_allocations && Array.isArray(hotel.group_allocations) && hotel.group_allocations.length > 0) {
          // עדכן את group_name בהתאם ל-participantGroups הנוכחיים
          const updatedAllocations = hotel.group_allocations.map((allocation) => {
            const currentGroup = participantGroups.find(g => g.id === allocation.group_id);
            return {
              ...allocation,
              group_name: currentGroup?.name || allocation.group_name,
              board_type: allocation.board_type || 'ארוחת בוקר'
            };
          });
          
          return {
            ...hotel,
            group_allocations: updatedAllocations,
            available_room_types: hotel.available_room_types || undefined,
            pricing_options: hotel.pricing_options || undefined,
            extras: hotel.extras || {},
            agent_notes: hotel.agent_notes || '',
            id: hotel.id || `hotel-${hotel.hotel_id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
          };
        }
        
        // אם אין group_allocations - צור אותם מהמידע הקיים (תאימות לאחור)
        const groupAllocations = participantGroups.map((group, idx) => ({
          group_id: group.id,
          group_name: group.name || `הרכב ${idx + 1}`,
          room_type: hotel.room_type || 'Standard Room',
          board_type: hotel.board_type || 'ארוחת בוקר',
          number_of_rooms: hotel.number_of_rooms || 1,
          price_per_night: hotel.price_per_night || 2500,
          net_price_per_night: hotel.net_price_per_night || 1800,
          extras: {
            extra_bed_adult: hotel.extras?.extra_bed_adult || { quantity: 0, price: 500 },
            extra_bed_child: hotel.extras?.extra_bed_child || { quantity: 0, price: 300 },
            child_sharing_bed: hotel.extras?.child_sharing_bed || { quantity: 0, price: 200 },
            late_checkout: hotel.extras?.late_checkout || { enabled: false, price: 800 },
            baby_crib: hotel.extras?.baby_crib || { enabled: false, price: 0 }
          }
        }));

        return {
          ...hotel,
          group_allocations: groupAllocations,
          available_room_types: hotel.available_room_types || [hotel.room_type || 'Standard Room'],
          pricing_options: hotel.pricing_options || {
            [hotel.room_type || 'Standard Room']: {
              sale_price: hotel.price_per_night || 2500,
              net_price: hotel.net_price_per_night || 1800
            }
          },
          extras: hotel.extras || {},
          agent_notes: hotel.agent_notes || '',
          id: hotel.id || `hotel-${hotel.hotel_id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
        };
      }),
      attractions: (dest.attractions || []).map((attraction) => ({
        ...attraction,
        // **תיקון: וידוא שparticipants הוא אובייקט**
        participants: typeof attraction.participants === 'object' && attraction.participants !== null ?
        attraction.participants :
        { adults: 2, children: 0, infants: 0 }
      })),
      flights: (dest.flights || []).map((flight) => ({
        ...flight,
        // **תיקון: וידוא שpassengers הוא אובייקט**
        passengers: typeof flight.passengers === 'object' && flight.passengers !== null ?
        flight.passengers :
        { adults: 2, children: 0, infants: 0 }
      })),
      transfers: dest.transfers || []
    }));

    return {
      ...existingQuote,
      participant_groups: participantGroups,
      destinations: cleanDestinations
    };
  };

  const [formData, setFormData] = useState(initializeFormData(quote));

  const [selectedDestination, setSelectedDestination] = useState("");
  const [dateRange, setDateRange] = useState({
    from: undefined,
    to: undefined
  });
  // searchTerms הוסר - כל קומפוננטה משתמשת ב-local state
  const [expandedDestinations, setExpandedDestinations] = useState({});

  // New states for pre-loaded data
  const [destinationsData, setDestinationsData] = useState([]);
  const [availableHotels, setAvailableHotels] = useState([]);
  const [availableAttractions, setAvailableAttractions] = useState([]);
  const [pricingRecords, setPricingRecords] = useState([]); // **הוספת תמחור AI**

  // Load initial data on component mount
  useEffect(() => {
    loadInitialData();
  }, []);

  // עדכון תאריכי ברירת מחדל כאשר יש יעדים קיימים
  useEffect(() => {
    if (formData.destinations && formData.destinations.length > 0 && !dateRange.from) {
      const lastDestination = formData.destinations[formData.destinations.length - 1];
      if (lastDestination.check_out) {
        setDateRange({ from: parseISO(lastDestination.check_out), to: undefined });
      }
    }
  }, [formData.destinations]);

  const loadPricingData = async () => {
    try {
      console.log('🔄 Refreshing pricing data...');
      const latestPricing = await HotelPricing.list();
      console.log(`📋 Loaded ${latestPricing.length} pricing records`);
      setPricingRecords(latestPricing);
    } catch (error) {
      console.error("Error refreshing pricing data:", error);
    }
  };

  const refreshHotelsData = async () => {
    try {
      console.log('🔄 Refreshing hotels data...');
      const hotelsLoaded = await Hotel.list();
      setAvailableHotels(hotelsLoaded);
      console.log(`📋 Loaded ${hotelsLoaded.length} hotels`);
    } catch (error) {
      console.error("Error refreshing hotels data:", error);
    }
  };

  const loadInitialData = async () => {
    try {
      const [destinationsLoaded, hotelsLoaded, attractionsLoaded, pricingLoaded] = await Promise.all([
      Destination.list(),
      Hotel.list(),
      Attraction.list(),
      HotelPricing.list() // **טעינת נתוני תמחור AI**
      ]);
      setDestinationsData(destinationsLoaded);
      setAvailableHotels(hotelsLoaded);
      setAvailableAttractions(attractionsLoaded);
      setPricingRecords(pricingLoaded); // **שמירת נתוני תמחור**
    } catch (error) {
      console.error("Error loading initial data:", error);
    }
  };

  useEffect(() => {
    if (pricingRecords.length > 0) {
      console.log('📊 Pricing data updated, available records:', pricingRecords.length);
    }
  }, [pricingRecords]);

  const calculateNights = (checkIn, checkOut) => {
    if (!checkIn || !checkOut) return 0;
    try {
      const checkInDate = parseISO(checkIn);
      const checkOutDate = parseISO(checkOut);
      return isValid(checkInDate) && isValid(checkOutDate) ? differenceInDays(checkOutDate, checkInDate) : 0;
    } catch (e) {
      return 0;
    }
  };

  const addDestinationStay = () => {
    if (!selectedDestination || !dateRange.from || !dateRange.to) return;

    // Use destinationsData from state instead of prop
    const destinationInfo = destinationsData.find((d) => d.id === selectedDestination);
    if (!destinationInfo) return;

    // Use the main form's participant breakdown for the destination's guest config.
    // For now, assuming the first group represents the primary guest count for a destination's default config.
    const guestConfigForDest = Array.isArray(formData.participant_groups) && formData.participant_groups.length > 0 ?
    formData.participant_groups[0] :
    { adults: 2, children: 0, infants: 0 };


    const newDestination = {
      id: `temp-${Date.now()}`,
      destination_id: selectedDestination, // This is the actual destination ID
      destination_name: destinationInfo.name,
      destination_image_url: destinationInfo.image_url,
      check_in: format(dateRange.from, 'yyyy-MM-dd'),
      check_out: format(dateRange.to, 'yyyy-MM-dd'),
      hotels: [],
      attractions: [],
      flights: [],
      transfers: [], // Initialize transfers array
      guests: { ...guestConfigForDest, rooms: 1 } // Use main form's config and add rooms
    };
    setFormData((prev) => ({ ...prev, destinations: [...prev.destinations, newDestination] }));

    // **תוקן: אין להרחיב אוטומטית יעדים חדשים**
    // setExpandedDestinations((prev) => ({ ...prev, [newDestination.id]: true }));

    setSelectedDestination("");
    // לאחר הוספת יעד, הצעת התאריכים הבאים: check-in = check-out של היעד האחרון, check-out פתוח
    setDateRange({ from: dateRange.to, to: undefined });
  };

  useEffect(() => {
    // סידור היעדים לפי תאריך צ'ק-אין בכל שינוי
    if (formData.destinations && formData.destinations.length > 1) {
      const sortedDestinations = [...formData.destinations].sort((a, b) => new Date(a.check_in) - new Date(b.check_in));
      // רק אם הסדר באמת השתנה
      if (JSON.stringify(sortedDestinations) !== JSON.stringify(formData.destinations)) {
        setFormData((prev) => ({ ...prev, destinations: sortedDestinations }));
      }
    }
  }, [formData.destinations]);

  const addHotelsToDestination = (destinationId, selectedHotels) => {
    const destination = formData.destinations.find((d) => d.id === destinationId);
    if (!destination) {
      console.error(`Destination with ID ${destinationId} not found`);
      return;
    }

    const { check_in, check_out } = destination;
    const participantGroups = Array.isArray(formData.participant_groups) ? formData.participant_groups : [];

    console.log('🔧 Adding hotels with participant groups:', participantGroups);

    if (participantGroups.length === 0) {
      console.error('❌ No participant groups found!');
      return;
    }

    const newHotelEntries = [];

    selectedHotels.forEach((hotel) => {
      console.log(`\n🔍 Processing hotel: ${hotel.name} (ID: ${hotel.id})`);

      // סנן את רשומות התמחור הרלוונטיות למלון ולתאריכים
      const relevantPricing = pricingRecords.filter((p) => {
        const priceStart = new Date(p.start_date);
        const priceEnd = new Date(p.end_date);
        const checkInDate = new Date(check_in);
        const checkOutDate = new Date(check_out);

        return p.hotel_id === hotel.id &&
        checkInDate >= priceStart &&
        checkOutDate <= priceEnd;
      });

      console.log(`✅ Found ${relevantPricing.length} relevant pricing records for ${hotel.name}`);
      
      // **סינון לפי מינימום לילות - קריטי לתמחור נכון!**
      const numberOfNights = calculateNights(check_in, check_out);
      const filteredByMinNights = relevantPricing.filter((p) => {
        if (p.minimum_nights_discount && p.minimum_nights_discount.minimum_nights) {
          const requiredNights = p.minimum_nights_discount.minimum_nights;
          if (numberOfNights < requiredNights) {
            console.log(`⚠️ Filtering out ${p.room_type} (${p.price_type}) - requires ${requiredNights} nights, booking is ${numberOfNights} nights`);
            return false;
          }
        }
        return true;
      });
      
      console.log(`✅ After minimum nights filter: ${filteredByMinNights.length} records remain`);

      // **פונקציה משופרת למציאת התאמה בין שמות חדרים**
      const normalizeRoomName = (name) => {
        return name.toLowerCase()
          .replace(/\s+/g, '')
          .replace(/[^\w]/g, '')
          .replace(/room$/i, '')
          .replace(/^room/i, '');
      };

      const findMatchingRoomType = (newName, existingTypes) => {
        const newNormalized = normalizeRoomName(newName);
        const exactMatch = existingTypes.find(existing => 
          normalizeRoomName(existing) === newNormalized
        );
        if (exactMatch) {
          console.log(`🎯 Exact match: "${newName}" → "${exactMatch}"`);
          return exactMatch;
        }
        const partialMatch = existingTypes.find(existing => {
          const existingNorm = normalizeRoomName(existing);
          return newNormalized.includes(existingNorm) || existingNorm.includes(newNormalized);
        });
        if (partialMatch) {
          console.log(`🎯 Partial match: "${newName}" → "${partialMatch}"`);
          return partialMatch;
        }
        console.log(`⚠️ No match for "${newName}"`);
        return newName.trim();
      };

      // **איחוד כל סוגי החדרים מכל המקורות**
      const masterRoomTypes = hotel.room_types || [];
      const allRoomTypesFromPricing = [...new Set(relevantPricing.map(p => p.room_type))];
      
      // מיפוי שמות חדרים חדשים לקיימים
      const mappedRoomTypes = allRoomTypesFromPricing.map(roomType => 
        findMatchingRoomType(roomType, masterRoomTypes)
      );
      
      // איחוד סופי ללא כפילויות
      const allAvailableRoomTypes = [...new Set([...masterRoomTypes, ...mappedRoomTypes])].filter(rt => rt && rt.trim());

      console.log('🏨 Room types:', {
        master: masterRoomTypes,
        fromPricing: allRoomTypesFromPricing,
        mapped: mappedRoomTypes,
        final: allAvailableRoomTypes
      });

      const defaultRoomType = allAvailableRoomTypes[0] || 'חדר סטנדרט';

      // **בנה pricing options - לכל סוג חדר, בחר את המחיר הזול ביותר**
      const pricingOptions = {};

      if (filteredByMinNights.length > 0) {
        filteredByMinNights.forEach((p) => {
          // מצא את שם החדר הממופה
          const mappedRoomType = findMatchingRoomType(p.room_type, masterRoomTypes);
          
          // חשב מחירים עם הנחות
          const calculated = calculatePriceWithDiscounts(p, check_in, numberOfNights);
          
          console.log(`💰 "${p.room_type}" → "${mappedRoomType}": NET=${calculated.netPrice}, SALE=${calculated.salePrice}, type=${p.price_type}${p.promotion_name ? ` (${p.promotion_name})` : ''}`);

          // **בחר את המחיר הזול ביותר לפי NET (העלות הנמוכה ביותר)**
          if (!pricingOptions[mappedRoomType] || calculated.netPrice < pricingOptions[mappedRoomType].net_price) {
            pricingOptions[mappedRoomType] = {
              sale_price: calculated.salePrice,
              net_price: calculated.netPrice,
              original_sale_price: p.sale_price_per_night,
              original_net_price: p.net_price_per_night,
              discounts: calculated.appliedDiscounts,
              extraCharges: calculated.extraCharges,
              pricingRecord: p
            };
            
            console.log(`✅ Best NET price for "${mappedRoomType}": NET=฿${calculated.netPrice} (SALE=฿${calculated.salePrice}), source=${p.price_type}${p.promotion_name ? ` "${p.promotion_name}"` : ''}`);
          } else {
            console.log(`   Skipping - existing NET is cheaper: ฿${pricingOptions[mappedRoomType].net_price} < ฿${calculated.netPrice}`);
          }
        });
      }

      // אם אין תמחור, צור ברירת מחדל
      if (Object.keys(pricingOptions).length === 0) {
        pricingOptions[defaultRoomType] = {
          sale_price: 2500,
          net_price: 1800,
          original_sale_price: 2500,
          original_net_price: 1800,
          discounts: []
        };
      }

      const defaultPricing = pricingOptions[defaultRoomType] || pricingOptions[Object.keys(pricingOptions)[0]];

      // **צור הרכבים נפרדים לכל קבוצת משתתפים - תמיד!**
      const groupAllocations = participantGroups.map((group, idx) => {
        // קבל מחירי תוספות מ-pricing record (עם הנחות אם רלוונטי)
        const extraCharges = defaultPricing.extraCharges || defaultPricing.pricingRecord?.extra_charges || {};
        
        const allocation = {
          group_id: group.id,
          group_name: group.name || `הרכב ${idx + 1}`,
          room_type: defaultRoomType,
          board_type: 'ארוחת בוקר',
          number_of_rooms: 1,
          price_per_night: defaultPricing.sale_price,
          net_price_per_night: defaultPricing.net_price,
          applied_discounts: defaultPricing.discounts || [],
          extras: {
            extra_bed_adult: { quantity: 0, price: extraCharges.extra_bed_adult || 500 },
            extra_bed_child: { quantity: 0, price: extraCharges.extra_bed_child || 300 },
            child_sharing_bed: { quantity: 0, price: extraCharges.child_sharing_bed || 200 },
            late_checkout: { enabled: false, price: extraCharges.late_checkout || 800 },
            baby_crib: { enabled: false, price: extraCharges.baby_crib || 0 }
          }
        };
        console.log(`✨ Created allocation for group ${idx + 1}:`, {
          room_type: allocation.room_type,
          net_price: allocation.net_price_per_night,
          sale_price: allocation.price_per_night,
          discounts: allocation.applied_discounts,
          extras: allocation.extras
        });
        return allocation;
      });

      const hotelEntry = {
        id: `hotel-${hotel.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        hotel_id: hotel.id,
        hotel_name: hotel.name,
        image_url: hotel.image_urls?.[0] || '',
        available_room_types: allAvailableRoomTypes.length > 0 ? allAvailableRoomTypes : [defaultRoomType],
        pricing_options: pricingOptions,
        group_allocations: groupAllocations,
        agent_notes: '',
        is_selected: true
      };

      console.log(`💰 Final hotel entry for "${hotel.name}":`, hotelEntry);
      newHotelEntries.push(hotelEntry);
    });

    // עדכן את הסטייט עם המלונות החדשים
    console.log('💾 Updating state with new hotel entries:', newHotelEntries);
    setFormData((prev) => ({
      ...prev,
      destinations: prev.destinations.map((dest) =>
      dest.id === destinationId ?
      { ...dest, hotels: [...dest.hotels, ...newHotelEntries] } :
      dest
      )
    }));
  };

  const addAttractionToDestination = (destinationId, attraction) => {
    const participantGroups = Array.isArray(formData.participant_groups) ? formData.participant_groups : [];

    const groupAllocations = participantGroups.map((group, idx) => ({
      group_id: group.id,
      group_name: group.name || `הרכב ${idx + 1}`,
      adults: group.adults || 0,
      children: group.children || 0,
      infants: group.infants || 0,
      price_per_adult: attraction.price_per_adult || attraction.price || 0,
      price_per_child: attraction.price_per_child || 0,
      price_per_infant: attraction.price_per_infant || 0
    }));

    const dest = formData.destinations.find((d) => d.id === destinationId);
    setFormData((prev) => ({
      ...prev,
      destinations: prev.destinations.map((dest) =>
      dest.id === destinationId ? {
        ...dest,
        attractions: [...(dest.attractions || []), {
          attraction_id: attraction.id,
          attraction_name: attraction.name,
          price_per_adult: attraction.price_per_adult || attraction.price || 0,
          price_per_child: attraction.price_per_child || 0,
          price_per_infant: attraction.price_per_infant || 0,
          group_allocations: groupAllocations,
          date: dest.check_in
        }]
      } : dest
      )
    }));
  };

  // תיקון: הוספת טיסה עם תאריך נפרד
  const addFlightToDestination = (destinationId) => {
    const participantGroups = Array.isArray(formData.participant_groups) ? formData.participant_groups : [];

    const groupAllocations = participantGroups.map((group, idx) => ({
      group_id: group.id,
      group_name: group.name || `הרכב ${idx + 1}`,
      adults: group.adults || 0,
      children: group.children || 0,
      infants: group.infants || 0,
      price_per_adult: 0,
      price_per_child: 0,
      price_per_infant: 0
    }));

    const dest = formData.destinations.find((d) => d.id === destinationId);
    setFormData((prev) => ({
      ...prev,
      destinations: prev.destinations.map((dest) =>
      dest.id === destinationId ? {
        ...dest,
        flights: [...(dest.flights || []), {
          id: `flight-${Date.now()}`,
          airline: "",
          flight_number: "",
          route: "",
          price_per_adult: 0,
          price_per_child: 0,
          price_per_infant: 0,
          group_allocations: groupAllocations,
          date: dest.check_in,
          departure_time: "",
          arrival_time: ""
        }]
      } : dest
      )
    }));
  };

  // הוספת אופציה להסעות בכל יעד
  const addTransferToDestination = (destinationId) => {
    const participantGroups = Array.isArray(formData.participant_groups) ? formData.participant_groups : [];

    const groupAllocations = participantGroups.map((group, idx) => ({
      group_id: group.id,
      group_name: group.name || `הרכב ${idx + 1}`,
      adults: group.adults || 0,
      children: group.children || 0,
      infants: group.infants || 0,
      price_per_group: 0
    }));

    setFormData((prev) => ({
      ...prev,
      destinations: prev.destinations.map((dest) =>
      dest.id === destinationId ? {
        ...dest,
        transfers: [...(dest.transfers || []), {
          id: `transfer-${Date.now()}`,
          route: "",
          vehicle_type: "Private Car",
          price: 0,
          date: dest.check_in,
          notes: "",
          group_allocations: groupAllocations
        }]
      } : dest
      )
    }));
  };

  // Helper function for deep updates
  const updateNestedField = (path, value) => {
    setFormData((prev) => {
      const newFormData = JSON.parse(JSON.stringify(prev)); // Deep copy
      let current = newFormData;
      for (let i = 0; i < path.length - 1; i++) {
        current = current[path[i]];
      }
      current[path[path.length - 1]] = value;
      return newFormData;
    });
  };

  // **שדרוג הפונקציה לעדכון סוג חדר עם מחירים**
  const updateRoomTypeAndPrice = (destIndex, hotelIndex, newRoomType) => {
    const dest = formData.destinations[destIndex];
    const hotel = dest.hotels[hotelIndex];

    console.log(`🔄 Updating room type for ${hotel.hotel_name} from ${hotel.room_type} to ${newRoomType}`);

    // אם יש לנו pricing_options, השתמש בהם
    if (hotel.pricing_options && hotel.pricing_options[newRoomType]) {
      const newPricing = hotel.pricing_options[newRoomType];
      updateNestedField(['destinations', destIndex, 'hotels', hotelIndex, 'room_type'], newRoomType);
      updateNestedField(['destinations', destIndex, 'hotels', hotelIndex, 'price_per_night'], newPricing.sale_price);
      updateNestedField(['destinations', destIndex, 'hotels', hotelIndex, 'net_price_per_night'], newPricing.net_price);
    } else {
      // נסה לחפש במאגר התמחור
      const checkInDate = new Date(dest.check_in);
      const checkOutDate = new Date(dest.check_out);

      const newPricing = pricingRecords.find((record) => {
        const priceStart = new Date(record.start_date);
        const priceEnd = new Date(record.end_date);
        return (
          record.hotel_id === hotel.hotel_id &&
          record.room_type === newRoomType &&
          checkInDate >= priceStart &&
          checkOutDate <= priceEnd);

      });

      if (newPricing) {
        updateNestedField(['destinations', destIndex, 'hotels', hotelIndex, 'room_type'], newRoomType);
        updateNestedField(['destinations', destIndex, 'hotels', hotelIndex, 'net_price_per_night'], newPricing.net_price_per_night);
        updateNestedField(['destinations', destIndex, 'hotels', hotelIndex, 'price_per_night'], newPricing.sale_price_per_night);
      } else {
        console.warn(`⚠️ No pricing found for room type ${newRoomType}`);
        updateNestedField(['destinations', destIndex, 'hotels', hotelIndex, 'room_type'], newRoomType);
      }
    }
  };

  const removeItem = (destId, itemType, itemIndex) => {
    setFormData((prev) => ({
      ...prev,
      destinations: prev.destinations.map((dest) =>
      dest.id === destId ? { ...dest, [itemType]: dest[itemType].filter((_, i) => i !== itemIndex) } : dest
      )
    }));
  };

  const calculateGroupAllocationTotal = (allocation, nights) => {
    if (!allocation || !nights) return 0;
    let basePrice = (allocation.price_per_night || 0) * nights * (allocation.number_of_rooms || 1);
    let extrasPrice = 0;
    if (allocation.extras) {
      const { extra_bed_adult, extra_bed_child, child_sharing_bed, late_checkout, baby_crib } = allocation.extras;
      extrasPrice += (extra_bed_adult?.quantity || 0) * (extra_bed_adult?.price || 0) * nights;
      extrasPrice += (extra_bed_child?.quantity || 0) * (extra_bed_child?.price || 0) * nights;
      extrasPrice += (child_sharing_bed?.quantity || 0) * (child_sharing_bed?.price || 0) * nights;
      if (late_checkout?.enabled) extrasPrice += late_checkout?.price || 0;
      if (baby_crib?.enabled) extrasPrice += baby_crib?.price || 0;
    }
    return basePrice + extrasPrice;
  };

  const calculateGroupAllocationNetTotal = (allocation, nights) => {
    if (!allocation || !nights) return 0;
    let basePrice = (allocation.net_price_per_night || 0) * nights * (allocation.number_of_rooms || 1);
    let extrasPrice = 0;
    if (allocation.extras) {
      const { extra_bed_adult, extra_bed_child, child_sharing_bed, late_checkout, baby_crib } = allocation.extras;
      extrasPrice += (extra_bed_adult?.quantity || 0) * (extra_bed_adult?.price || 0) * nights;
      extrasPrice += (extra_bed_child?.quantity || 0) * (extra_bed_child?.price || 0) * nights;
      extrasPrice += (child_sharing_bed?.quantity || 0) * (child_sharing_bed?.price || 0) * nights;
      if (late_checkout?.enabled) extrasPrice += late_checkout?.price || 0;
      if (baby_crib?.enabled) extrasPrice += baby_crib?.price || 0;
    }
    return basePrice + extrasPrice;
  };

  const calculateHotelTotal = (hotel, nights) => {
    if (!hotel || !nights) return 0;
    // אם יש group_allocations, חשב את הסכום של כל ההרכבים
    if (hotel.group_allocations && hotel.group_allocations.length > 0) {
      return hotel.group_allocations.reduce((sum, allocation) => 
        sum + calculateGroupAllocationTotal(allocation, nights), 0
      );
    }
    // fallback למבנה ישן
    let basePrice = (hotel.price_per_night || 0) * nights * (hotel.number_of_rooms || 1);
    let extrasPrice = 0;
    if (hotel.extras) {
      const { extra_bed_adult, extra_bed_child, child_sharing_bed, connecting_rooms, late_checkout, baby_crib } = hotel.extras;
      extrasPrice += (extra_bed_adult?.quantity || 0) * (extra_bed_adult?.price || 0) * nights;
      extrasPrice += (extra_bed_child?.quantity || 0) * (extra_bed_child?.price || 0) * nights;
      extrasPrice += (child_sharing_bed?.quantity || 0) * (child_sharing_bed?.price || 0) * nights;
      extrasPrice += (connecting_rooms?.quantity || 0) * (connecting_rooms?.price || 0);
      if (late_checkout?.enabled) extrasPrice += late_checkout?.price || 0;
      if (baby_crib?.enabled) extrasPrice += baby_crib?.price || 0;
    }
    return basePrice + extrasPrice;
  };

  const calculateHotelNetTotal = (hotel, nights) => {
    if (!hotel || !nights) return 0;
    // אם יש group_allocations, חשב את הסכום של כל ההרכבים
    if (hotel.group_allocations && hotel.group_allocations.length > 0) {
      return hotel.group_allocations.reduce((sum, allocation) => 
        sum + calculateGroupAllocationNetTotal(allocation, nights), 0
      );
    }
    // fallback למבנה ישן
    let basePrice = (hotel.net_price_per_night || 0) * nights * (hotel.number_of_rooms || 1);
    let extrasPrice = 0;
    if (hotel.extras) {
      const { extra_bed_adult, extra_bed_child, child_sharing_bed, connecting_rooms, late_checkout, baby_crib } = hotel.extras;
      extrasPrice += (extra_bed_adult?.quantity || 0) * (extra_bed_adult?.price || 0) * nights;
      extrasPrice += (extra_bed_child?.quantity || 0) * (extra_bed_child?.price || 0) * nights;
      extrasPrice += (child_sharing_bed?.quantity || 0) * (child_sharing_bed?.price || 0) * nights;
      extrasPrice += (connecting_rooms?.quantity || 0) * (connecting_rooms?.price || 0);
      if (late_checkout?.enabled) extrasPrice += late_checkout?.price || 0;
      if (baby_crib?.enabled) extrasPrice += baby_crib?.price || 0;
    }
    return basePrice + extrasPrice;
  };

  // תיקון חישוב טיסות כולל תינוקות
  const calculateFlightTotal = (flight) => {
    const passengers = flight.passengers || { adults: 0, children: 0, infants: 0 };
    const adultTotal = (passengers.adults || 0) * (flight.price_per_adult || 0);
    const childTotal = (passengers.children || 0) * (flight.price_per_child || 0);
    const infantTotal = (passengers.infants || 0) * (flight.price_per_infant || 0);
    return adultTotal + childTotal + infantTotal;
  };

  const calculateTotalPrice = () => {
    return (formData.destinations || []).reduce((total, dest) => {
      const nights = calculateNights(dest.check_in, dest.check_out);

      const hotelTotal = (dest.hotels || []).reduce((sum, hotel) =>
      hotel.is_selected ? sum + calculateHotelTotal(hotel, nights) : sum, 0
      );

      const attractionTotal = (dest.attractions || []).reduce((sum, item) => {
        // אם יש group_allocations, חשב לפי הרכבים
        if (item.group_allocations && item.group_allocations.length > 0) {
          return sum + item.group_allocations.reduce((groupSum, allocation) => {
            return groupSum + 
              (allocation.adults || 0) * (allocation.price_per_adult || 0) +
              (allocation.children || 0) * (allocation.price_per_child || 0) +
              (allocation.infants || 0) * (allocation.price_per_infant || 0);
          }, 0);
        }
        // fallback למבנה ישן
        const participants = item.participants || { adults: 0, children: 0, infants: 0 };
        const adultPrice = (item.price_per_adult || 0) * (participants.adults || 0);
        const childPrice = (item.price_per_child || 0) * (participants.children || 0);
        const infantPrice = (item.price_per_infant || 0) * (participants.infants || 0);
        return sum + adultPrice + childPrice + infantPrice;
      }, 0);

      const flightTotal = (dest.flights || []).reduce((sum, item) => {
        // אם יש group_allocations, חשב לפי הרכבים
        if (item.group_allocations && item.group_allocations.length > 0) {
          return sum + item.group_allocations.reduce((groupSum, allocation) => {
            return groupSum + 
              (allocation.adults || 0) * (allocation.price_per_adult || 0) +
              (allocation.children || 0) * (allocation.price_per_child || 0) +
              (allocation.infants || 0) * (allocation.price_per_infant || 0);
          }, 0);
        }
        // fallback למבנה ישן
        return sum + calculateFlightTotal(item);
      }, 0);

      const transferTotal = (dest.transfers || []).reduce((sum, item) => {
        // אם יש group_allocations, חשב לפי הרכבים
        if (item.group_allocations && item.group_allocations.length > 0) {
          return sum + item.group_allocations.reduce((groupSum, allocation) => {
            return groupSum + (allocation.price_per_group || 0);
          }, 0);
        }
        // fallback למבנה ישן
        return sum + (item.price || 0);
      }, 0);

      return total + hotelTotal + attractionTotal + flightTotal + transferTotal;
    }, 0);
  };

  const calculateOverallTravelDates = () => {
    if (formData.destinations.length === 0) return { check_in: null, check_out: null };
    const allCheckIns = formData.destinations.map((d) => d.check_in).filter(Boolean);
    const allCheckOuts = formData.destinations.map((d) => d.check_out).filter(Boolean);
    if (allCheckIns.length === 0) return { check_in: null, check_out: null };

    const minCheckIn = allCheckIns.reduce((a, b) => new Date(a) < new Date(b) ? a : b);
    const maxCheckOut = allCheckOuts.reduce((a, b) => new Date(a) > new Date(b) ? a : b); // Fixed logic: max date for check-out

    return {
      check_in: minCheckIn,
      check_out: maxCheckOut
    };
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // וידוא שparticipant_groups הוא מערך לפני החישוב
    const currentGroups = Array.isArray(formData.participant_groups) ? formData.participant_groups : [];
    const totalGuests = currentGroups.reduce((acc, group) => {
      return acc + (group.adults || 0) + (group.children || 0) + (group.infants || 0);
    }, 0);

    console.log('💾 Saving quote with data:', {
      participant_groups: formData.participant_groups,
      destinations: formData.destinations,
      hotels_with_allocations: formData.destinations?.map(d => ({
        destination: d.destination_name,
        hotels: d.hotels?.map(h => ({
          name: h.hotel_name,
          group_allocations: h.group_allocations
        }))
      }))
    });

    onSave({
      ...formData,
      travel_dates: calculateOverallTravelDates(),
      total_price: calculateTotalPrice(),
      number_of_guests: totalGuests // Ensure number_of_guests is updated from breakdown
    });
  };

  const toggleDestinationExpansion = (destId) => {
    setExpandedDestinations((prev) => ({ ...prev, [destId]: !prev[destId] }));
  };

  // רכיבי עזר
  const HotelMultiSelect = ({ destinationId }) => {// Removed availableHotels prop
    const [isOpen, setIsOpen] = useState(false);
    const [selectedHotels, setSelectedHotels] = useState([]);
    const [localSearchTerm, setLocalSearchTerm] = useState("");

    const handleHotelToggle = (hotel) => {
      setSelectedHotels((prev) => {
        const exists = prev.find((h) => h.id === hotel.id);
        if (exists) {
          return prev.filter((h) => h.id !== hotel.id);
        } else {
          return [...prev, hotel];
        }
      });
    };

    const handleAddSelected = () => {
      if (selectedHotels.length > 0) {
        addHotelsToDestination(destinationId, selectedHotels);
        setSelectedHotels([]);
        setLocalSearchTerm("");
        setIsOpen(false);
      }
    };

    // **תיקון קריטי: השוואה עם destination_id הנכון**
    const currentDestination = formData.destinations.find((d) => d.id === destinationId);
    const actualDestinationId = currentDestination?.destination_id;

    const filteredHotels = availableHotels.filter((h) =>
    h.name.toLowerCase().includes(localSearchTerm.toLowerCase()) && h.destination_id === actualDestinationId
    );

    return (
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-between">
            <span>בחר מלונות זמינים</span>
            <ChevronDown className="w-4 h-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <div className="p-4">
            <Input
              placeholder="חיפוש מלונות..."
              value={localSearchTerm}
              onChange={(e) => setLocalSearchTerm(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="mb-4" />

            <div className="max-h-64 overflow-y-auto space-y-2">
              {filteredHotels.map((hotel) =>
              <div key={hotel.id} className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded">
                  <Checkbox
                  checked={selectedHotels.some((h) => h.id === hotel.id)}
                  onCheckedChange={() => handleHotelToggle(hotel)} />

                  <div className="flex-1">
                    <div className="font-medium">{hotel.name}</div>
                    <div className="text-sm text-gray-500 flex items-center">
                      {[...Array(hotel.star_rating)].map((_, i) =>
                    <Star key={i} className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                    )}
                      {/* Removed hotel.price_range as it's not present in the Hotel entity directly and breaks UI */}
                    </div>
                  </div>
                </div>
              )}
              {filteredHotels.length === 0 &&
              <div className="text-center text-gray-500 py-4">
                    {localSearchTerm ? "לא נמצאו מלונות מתאימים לחיפוש" : "לא נמצאו מלונות עבור יעד זה"}
                </div>
              }
            </div>
            <div className="flex gap-2 mt-4">
              <Button
                onClick={handleAddSelected}
                disabled={selectedHotels.length === 0}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white">

                הוסף {selectedHotels.length} מלונות
              </Button>
              <Button variant="outline" onClick={() => setIsOpen(false)}>
                ביטול
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>);
  };

  // **רכיב בחירה חדש לאטרקציות**
  const AttractionMultiSelect = ({ destinationId }) => {// Removed availableAttractions prop
    const [isOpen, setIsOpen] = useState(false);
    const [selectedAttractions, setSelectedAttractions] = useState([]);
    const [localSearchTerm, setLocalSearchTerm] = useState("");

    const handleAttractionToggle = (attraction) => {
      setSelectedAttractions((prev) =>
      prev.some((a) => a.id === attraction.id) ?
      prev.filter((a) => a.id !== attraction.id) :
      [...prev, attraction]
      );
    };

    const handleAddSelected = () => {
      selectedAttractions.forEach((att) => addAttractionToDestination(destinationId, att));
      setSelectedAttractions([]);
      setLocalSearchTerm("");
      setIsOpen(false);
    };

    // **תיקון קריטי: השוואה עם destination_id הנכון**
    const currentDestination = formData.destinations.find((d) => d.id === destinationId);
    const actualDestinationId = currentDestination?.destination_id;

    const filteredAttractions = availableAttractions.filter((a) =>
    a.name.toLowerCase().includes(localSearchTerm.toLowerCase()) && a.destination_id === actualDestinationId
    );

    return (
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full justify-between">
            <span>בחר אטרקציות</span>
            <ChevronDown className="w-4 h-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <div className="p-4">
            <Input
              placeholder="חיפוש אטרקציות..."
              value={localSearchTerm}
              onChange={(e) => setLocalSearchTerm(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="mb-4" />

            <div className="max-h-64 overflow-y-auto space-y-2">
              {filteredAttractions.map((attraction) =>
              <div key={attraction.id} className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded">
                  <Checkbox
                  id={`att-${attraction.id}`}
                  checked={selectedAttractions.some((a) => a.id === attraction.id)}
                  onCheckedChange={() => handleAttractionToggle(attraction)} />

                  <Label htmlFor={`att-${attraction.id}`} className="flex-1 cursor-pointer">
                    <div className="font-medium">{attraction.name}</div>
                    <div className="text-sm text-gray-500">
                      ฿{attraction.price_per_adult || attraction.price || 0} למבוגר
                    </div>
                  </Label>
                </div>
              )}
              {filteredAttractions.length === 0 &&
              <div className="text-center text-gray-500 py-4">
                    {localSearchTerm ? "לא נמצאו אטרקציות מתאימות לחיפוש" : "לא נמצאו אטרקציות עבור יעד זה"}
                </div>
              }
            </div>
            <div className="flex gap-2 mt-4">
              <Button onClick={handleAddSelected} disabled={selectedAttractions.length === 0} className="flex-1">
                הוסף {selectedAttractions.length} אטרקציות
              </Button>
              <Button variant="outline" onClick={() => setIsOpen(false)}>ביטול</Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>);

  };

  const airlineOptions = [
  "Bangkok Airways",
  "Thai Airways",
  "VietJet",
  "AirAsia"];


  const handleParticipantGroupChange = (groupId, field, value) => {
    setFormData((prev) => {
      // וידוא שparticipant_groups הוא מערך
      const currentGroups = Array.isArray(prev.participant_groups) ? prev.participant_groups : [];

      return {
        ...prev,
        participant_groups: currentGroups.map((group) => {
          if (group.id === groupId) {
            const newGroup = { ...group, [field]: value };
            if (field === 'children') {
              // Adjust child_ages array size
              const newAges = Array(value).fill('');
              (group.child_ages || []).forEach((age, index) => {
                if (index < value) newAges[index] = age;
              });
              newGroup.child_ages = newAges;
            }
            return newGroup;
          }
          return group;
        })
      };
    });
  };

  const handleChildAgeChange = (groupId, childIndex, age) => {
    setFormData((prev) => {
      // וידוא שparticipant_groups הוא מערך
      const currentGroups = Array.isArray(prev.participant_groups) ? prev.participant_groups : [];

      return {
        ...prev,
        participant_groups: currentGroups.map((group) => {
          if (group.id === groupId) {
            const newChildAges = [...(group.child_ages || [])];
            newChildAges[childIndex] = age;
            return { ...group, child_ages: newChildAges };
          }
          return group;
        })
      };
    });
  };

  const addParticipantGroup = () => {
    setFormData((prev) => {
      // וידוא שparticipant_groups הוא מערך
      const currentGroups = Array.isArray(prev.participant_groups) ? prev.participant_groups : [];

      return {
        ...prev,
        participant_groups: [...currentGroups, {
          id: `group-${Date.now()}`,
          name: '', // שם אופציונלי להרכב
          adults: 2,
          children: 0,
          infants: 0,
          child_ages: []
        }]
      };
    });
  };

  const removeParticipantGroup = (groupId) => {
    setFormData((prev) => {
      // וידוא שparticipant_groups הוא מערך
      const currentGroups = Array.isArray(prev.participant_groups) ? prev.participant_groups : [];

      if (currentGroups.length > 1) {// Only allow removal if there's more than one group
        return {
          ...prev,
          participant_groups: currentGroups.filter((group) => group.id !== groupId)
        };
      }
      return prev; // If only one group, do nothing
    });
  };

  return (
    <div className="p-4 sm:p-6 bg-gray-50/80 min-h-screen" dir="rtl">
      <div className="max-w-7xl mx-auto">
        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={onCancel}>
                <ArrowRight className="w-5 h-5" />
              </Button>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">
                {quote ? `עריכת הצעה ${quote.quote_number || ''} | THAI CENTER` : "הצעת מחיר חדשה | THAI CENTER"}
              </h1>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onCancel}>ביטול</Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-700">
                <Save className="w-4 h-4 ml-2" />
                שמור הצעה
              </Button>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>פרטי לקוח והרכב משתתפים</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="client_name">שם לקוח *</Label>
                  <Input id="client_name" value={formData.client_name} onChange={(e) => setFormData((p) => ({ ...p, client_name: e.target.value }))} required />
                </div>
                <div>
                  <Label htmlFor="client_email">אימייל</Label>
                  <Input id="client_email" type="email" value={formData.client_email} onChange={(e) => setFormData((p) => ({ ...p, client_email: e.target.value }))} />
                </div>
                <div>
                  <Label htmlFor="client_phone">טלפון</Label>
                  <Input id="client_phone" type="tel" placeholder="+66-XX-XXX-XXXX" value={formData.client_phone} onChange={(e) => setFormData((p) => ({ ...p, client_phone: e.target.value }))} />
                </div>
              </div>

              {/* **הרכב משתתפים חדש עם תמיכה בריבוי קבוצות** */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <Label>הרכב משתתפים</Label>
                  <Button type="button" size="sm" variant="outline" onClick={addParticipantGroup}>
                    <Plus className="w-4 h-4 ml-2" />הוסף הרכב
                  </Button>
                </div>

                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                  {(Array.isArray(formData.participant_groups) ? formData.participant_groups : []).map((group, index) =>
                  <div key={group.id} className="bg-gray-50 p-4 rounded-lg border">
                      <div className="flex justify-between items-center mb-3">
                        <h4 className="font-semibold text-gray-700">הרכב {index + 1}</h4>
                        {(Array.isArray(formData.participant_groups) ? formData.participant_groups : []).length > 1 &&
                      <Button type="button" variant="ghost" size="sm" onClick={() => removeParticipantGroup(group.id)}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                      }
                      </div>
                      
                      {/* שדה שם להרכב */}
                      <div className="mb-3">
                        <Label htmlFor={`group-name-${group.id}`} className="text-sm">שם ההרכב (אופציונלי)</Label>
                        <Input 
                          id={`group-name-${group.id}`}
                          placeholder="לדוגמא: משפחת כהן, חברים..."
                          value={group.name || ''}
                          onChange={(e) => {
                            const newName = e.target.value;
                            console.log(`📝 Changing group ${group.id} name to: "${newName}"`);

                            setFormData((prev) => {
                              const updatedGroups = prev.participant_groups.map((g) => 
                                g.id === group.id ? { ...g, name: newName } : g
                              );

                              const updatedDestinations = prev.destinations.map(dest => ({
                                ...dest,
                                hotels: dest.hotels.map(hotel => ({
                                  ...hotel,
                                  group_allocations: hotel.group_allocations?.map(allocation => 
                                    allocation.group_id === group.id 
                                      ? { ...allocation, group_name: newName }
                                      : allocation
                                  )
                                }))
                              }));

                              return {
                                ...prev,
                                participant_groups: updatedGroups,
                                destinations: updatedDestinations
                              };
                            });
                          }}
                        />
                      </div>
                      
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <Label htmlFor={`adults-${group.id}`} className="text-sm flex items-center gap-1"><UserIcon className="w-3 h-3" />מבוגרים</Label>
                          <Input id={`adults-${group.id}`} type="number" min="0" value={group.adults || 0} onChange={(e) => handleParticipantGroupChange(group.id, 'adults', parseInt(e.target.value) || 0)} />
                        </div>
                        <div>
                          <Label htmlFor={`children-${group.id}`} className="text-sm flex items-center gap-1"><UsersIcon className="w-3 h-3" />ילדים</Label>
                          <Input id={`children-${group.id}`} type="number" min="0" value={group.children || 0} onChange={(e) => handleParticipantGroupChange(group.id, 'children', parseInt(e.target.value) || 0)} />
                        </div>
                        <div>
                          <Label htmlFor={`infants-${group.id}`} className="text-sm flex items-center gap-1"><Baby className="w-3 h-3" />תינוקות</Label>
                          <Input id={`infants-${group.id}`} type="number" min="0" value={group.infants || 0} onChange={(e) => handleParticipantGroupChange(group.id, 'infants', parseInt(e.target.value) || 0)} />
                        </div>
                      </div>
                      {(group.children || 0) > 0 &&
                    <div className="mt-3">
                          <Label>גילאי הילדים</Label>
                          <div className="grid grid-cols-3 gap-2 mt-1">
                            {Array.from({ length: group.children || 0 }).map((_, childIndex) =>
                        <Input
                          key={childIndex}
                          type="number"
                          placeholder={`ילד ${childIndex + 1}`}
                          value={(group.child_ages || [])[childIndex] || ''}
                          onChange={(e) => handleChildAgeChange(group.id, childIndex, parseInt(e.target.value) || 0)} />

                        )}
                          </div>
                        </div>
                    }
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-lg border-0">
            <CardHeader className="bg-gradient-to-l from-blue-50 to-teal-50">
              <CardTitle className="text-2xl">בנה מסלול טיול</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 p-8">
              {/* קטע הוספת יעד */}
              <div className="bg-gray-100 p-4 rounded-lg border flex flex-col md:flex-row gap-4 items-end">
                <div className="flex-1">
                  <Label htmlFor="select_destination">הוסף יעד לטיול</Label>
                  <Select value={selectedDestination} onValueChange={setSelectedDestination}>
                    <SelectTrigger id="select_destination"><SelectValue placeholder="בחר יעד" /></SelectTrigger>
                    {/* Use destinationsData from state */}
                    <SelectContent>{(destinationsData || []).map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <Label>תאריכים</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-start">
                        {dateRange && dateRange.from ? 
                          (dateRange.to ? `${format(dateRange.from, 'dd/MM/yy')} - ${format(dateRange.to, 'dd/MM/yy')}` : `מ-${format(dateRange.from, 'dd/MM/yy')} - בחר סיום`) 
                          : 'בחר טווח תאריכים'}
                        <CalendarIcon className="mr-auto h-4 w-4 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="range"
                        selected={dateRange}
                        onSelect={(range) => setDateRange(range || { from: undefined, to: undefined })}
                        defaultMonth={dateRange?.from || new Date()} />

                      <div className="p-2 border-t flex justify-end">
                          <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDateRange({ from: undefined, to: undefined })}>

                            נקה
                          </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                <Button type="button" onClick={addDestinationStay} className="w-full md:w-auto" disabled={!selectedDestination || !dateRange || !dateRange.from || !dateRange.to}>
                  <Plus className="w-4 h-4 ml-2" />הוסף
                </Button>
              </div>

              {/* רשימת היעדים שנוספו */}
              <div className="space-y-6 pt-6">
                {(formData.destinations || []).map((dest, destIndex) =>
                <Collapsible key={dest.id} className="border-2 shadow-lg rounded-lg overflow-hidden" onOpenChange={(isOpen) => setExpandedDestinations((p) => ({ ...p, [dest.id]: isOpen }))} open={expandedDestinations[dest.id]}>
                    <CollapsibleTrigger asChild>
                      <div className="flex justify-between items-center bg-gray-50 cursor-pointer p-4">
                        <div className="flex items-center gap-3">
                          <MapPin className="w-5 h-5" />
                          <CardTitle>{dest.destination_name}</CardTitle>
                          <Badge variant="outline">
                            {format(parseISO(dest.check_in), 'dd/MM')} - {format(parseISO(dest.check_out), 'dd/MM')}
                          </Badge>
                          <Badge>{calculateNights(dest.check_in, dest.check_out)} לילות</Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button type="button" variant="ghost" size="icon" onClick={(e) => {e.stopPropagation();toggleDestinationExpansion(dest.id);}}>
                            <ChevronDown className={`w-5 h-5 transition-transform ${expandedDestinations[dest.id] ? 'rotate-180' : ''}`} />
                          </Button>
                          <Button type="button" variant="ghost" size="icon" onClick={(e) => {
                          e.stopPropagation();
                          setFormData((p) => ({ ...p, destinations: p.destinations.filter((d) => d.id !== dest.id) }));
                        }}>
                            <X className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </div>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      <CardContent className="pt-6 space-y-8">
                        {/* **עריכת תאריכים חדש** */}
                        <div className="bg-gray-100 p-3 rounded-md">
                          <h4 className="font-semibold mb-2">עריכת תאריכי שהייה</h4>
                          <div className="flex gap-4 items-end">
                            <div className="flex-1">
                              <Label className="text-xs">צ'ק אין</Label>
                              <Input type="date" value={dest.check_in} onChange={(e) => updateNestedField(['destinations', destIndex, 'check_in'], e.target.value)} />
                            </div>
                            <div className="flex-1">
                              <Label className="text-xs">צ'ק אאוט</Label>
                              <Input type="date" value={dest.check_out} onChange={(e) => updateNestedField(['destinations', destIndex, 'check_out'], e.target.value)} />
                            </div>
                          </div>
                        </div>

                        {/* מלונות */}
                        <div className="mb-8">
                          <div className="flex items-center justify-between mb-4">
                            <h4 className="text-lg font-semibold flex items-center gap-2">
                              <HotelIcon className="w-5 h-5" />
                              מלונות ({(dest.hotels || []).length})
                            </h4>
                            <Button 
                              type="button" 
                              variant="ghost" 
                              size="sm" 
                              onClick={refreshHotelsData}
                              className="text-blue-600 hover:text-blue-700"
                            >
                              <RefreshCw className="w-4 h-4 ml-1" />
                              רענן מלונות
                            </Button>
                          </div>

                          <HotelMultiSelect
                          destinationId={dest.id}
                          // availableHotels prop removed, component uses internal state now
                        />


                          <div className="mt-4 space-y-4">
                            {(dest.hotels || []).map((hotel, hIndex) =>
                          <Card key={hotel.id} className={`border-2 ${hotel.is_selected ? 'border-green-500 bg-green-50' : 'border-gray-200'}`}>
                                <CardHeader className="bg-slate-50 pb-3 p-6 flex flex-col space-y-1.5">
                                  <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-3">
                                      <Switch
                                    checked={hotel.is_selected}
                                    onCheckedChange={(checked) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'is_selected'], checked)} />

                                      <div>
                                        <h5 className="font-bold">{hotel.hotel_name}</h5>
                                        <p className="text-sm text-gray-600">לילות: {calculateNights(dest.check_in, dest.check_out)}</p>
                                      </div>
                                    </div>
                                    <Button variant="ghost" size="sm" onClick={() => removeItem(dest.id, 'hotels', hIndex)}>
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </CardHeader>
                                <CardContent className="bg-slate-50 pt-0 p-6 space-y-4">
                                  {hotel.image_url &&
                              <img src={hotel.image_url} alt={hotel.hotel_name} className="w-full h-32 object-cover rounded-md" />
                              }
                                  
                                  {/* **הצגת הרכבים לכל קבוצה** */}
                                  <div className="space-y-4">
                                      {(hotel.group_allocations || []).map((allocation, gIndex) => {
                                        const groupInfo = formData.participant_groups?.find(g => g.id === allocation.group_id);
                                        const nights = calculateNights(dest.check_in, dest.check_out);
                                        return (
                                          <div key={gIndex} className="bg-white p-4 rounded-lg border-2 border-indigo-200">
                                            <div className="flex justify-between items-center mb-3">
                                              <h6 className="font-bold text-indigo-800 flex items-center gap-2">
                                                <UsersIcon className="w-4 h-4" />
                                                {groupInfo?.name || `הרכב ${gIndex + 1}`}
                                                {groupInfo && (
                                                  <span className="text-xs font-normal text-gray-600">
                                                    ({groupInfo.adults || 0} מבוגרים, {groupInfo.children || 0} ילדים, {groupInfo.infants || 0} תינוקות)
                                                  </span>
                                                )}
                                              </h6>
                                              <Button 
                                                type="button"
                                                variant="ghost" 
                                                size="sm"
                                                onClick={() => {
                                                  const newAllocations = hotel.group_allocations.filter((_, idx) => idx !== gIndex);
                                                  updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations'], newAllocations);
                                                }}
                                                className="text-red-500 hover:text-red-700"
                                              >
                                                <Trash2 className="w-4 h-4" />
                                              </Button>
                                            </div>
                                            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                                             <div>
                                               <Label>סוג חדר</Label>
                                               <Select
                                                 value={allocation.room_type}
                                                 onValueChange={(v) => {
                                                   const newPricing = hotel.pricing_options?.[v] || { sale_price: 2500, net_price: 1800, extraCharges: {} };
                                                   updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'room_type'], v);
                                                   updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'price_per_night'], newPricing.sale_price);
                                                   updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'net_price_per_night'], newPricing.net_price);
                                                   
                                                   // עדכן מחירי תוספות מהחוזה
                                                   if (newPricing.extraCharges) {
                                                     const extras = allocation.extras || {};
                                                     updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras'], {
                                                       extra_bed_adult: { quantity: extras.extra_bed_adult?.quantity || 0, price: newPricing.extraCharges.extra_bed_adult || 500 },
                                                       extra_bed_child: { quantity: extras.extra_bed_child?.quantity || 0, price: newPricing.extraCharges.extra_bed_child || 300 },
                                                       child_sharing_bed: { quantity: extras.child_sharing_bed?.quantity || 0, price: newPricing.extraCharges.child_sharing_bed || 200 },
                                                       late_checkout: { enabled: extras.late_checkout?.enabled || false, price: newPricing.extraCharges.late_checkout || 800 },
                                                       baby_crib: { enabled: extras.baby_crib?.enabled || false, price: newPricing.extraCharges.baby_crib || 0 }
                                                     });
                                                   }
                                                   
                                                   // שמור את הנחות שהוחלו
                                                   if (newPricing.discounts && newPricing.discounts.length > 0) {
                                                     updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'applied_discounts'], newPricing.discounts);
                                                   }
                                                 }}>
                                                 <SelectTrigger><SelectValue /></SelectTrigger>
                                                 <SelectContent>
                                                   {(hotel.available_room_types || ["Superior", "Deluxe"]).map((type) =>
                                                     <SelectItem key={type} value={type}>{type}</SelectItem>
                                                   )}
                                                 </SelectContent>
                                               </Select>
                                               
                                               {/* הצגת הנחות שהוחלו */}
                                               {allocation.applied_discounts && allocation.applied_discounts.length > 0 && (
                                                 <div className="mt-2 space-y-1">
                                                   {allocation.applied_discounts.map((discount, idx) => (
                                                     <div key={idx} className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded flex items-center gap-1">
                                                       ✓ {discount.description}: 
                                                       {discount.percentage && ` ${discount.percentage}%`}
                                                       {` (-฿${discount.amount.toFixed(0)})`}
                                                     </div>
                                                   ))}
                                                 </div>
                                               )}
                                             </div>
                                             <div>
                                               <Label>פנסיון</Label>
                                               <Select
                                                 value={allocation.board_type || 'ארוחת בוקר'}
                                                 onValueChange={(v) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'board_type'], v)}>
                                                 <SelectTrigger><SelectValue /></SelectTrigger>
                                                 <SelectContent>
                                                   <SelectItem value="רק חדר">רק חדר</SelectItem>
                                                   <SelectItem value="ארוחת בוקר">ארוחת בוקר</SelectItem>
                                                   <SelectItem value="מלא">מלא</SelectItem>
                                                 </SelectContent>
                                               </Select>
                                             </div>
                                             <div>
                                               <Label>כמות חדרים</Label>
                                               <Input type="number" min="1" value={allocation.number_of_rooms} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'number_of_rooms'], parseInt(e.target.value))} />
                                             </div>
                                             <div>
                                               <Label>מחיר NET ללילה (฿)</Label>
                                               <Input
                                                 type="number"
                                                 value={allocation.net_price_per_night || 0}
                                                 onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'net_price_per_night'], parseFloat(e.target.value))}
                                                 className="text-blue-600 font-semibold" />
                                             </div>
                                             <div>
                                               <Label>מחיר SALE ללילה (฿)</Label>
                                               <Input
                                                 type="number"
                                                 value={allocation.price_per_night}
                                                 onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'price_per_night'], parseFloat(e.target.value))}
                                                 className="text-green-600 font-semibold" />
                                             </div>
                                            </div>
                                            
                                            {/* תוספות להרכב */}
                                            <div className="mt-4">
                                              <h6 className="font-semibold text-sm mb-2">תוספות להרכב זה</h6>
                                              <div className="grid grid-cols-3 gap-3">
                                                <div>
                                                  <Label className="text-xs">מיטה נוספת מבוגר</Label>
                                                  <div className="flex gap-1">
                                                    <Input type="number" placeholder="כמות" value={allocation.extras?.extra_bed_adult?.quantity || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'extra_bed_adult', 'quantity'], parseInt(e.target.value) || 0)} className="text-xs" />
                                                    <Input type="number" placeholder="₪" value={allocation.extras?.extra_bed_adult?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'extra_bed_adult', 'price'], parseFloat(e.target.value) || 0)} className="text-xs" />
                                                  </div>
                                                </div>
                                                <div>
                                                  <Label className="text-xs">מיטה נוספת ילד</Label>
                                                  <div className="flex gap-1">
                                                    <Input type="number" placeholder="כמות" value={allocation.extras?.extra_bed_child?.quantity || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'extra_bed_child', 'quantity'], parseInt(e.target.value) || 0)} className="text-xs" />
                                                    <Input type="number" placeholder="₪" value={allocation.extras?.extra_bed_child?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'extra_bed_child', 'price'], parseFloat(e.target.value) || 0)} className="text-xs" />
                                                  </div>
                                                </div>
                                                <div>
                                                  <Label className="text-xs">ילד חולק מיטה</Label>
                                                  <div className="flex gap-1">
                                                    <Input type="number" placeholder="כמות" value={allocation.extras?.child_sharing_bed?.quantity || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'child_sharing_bed', 'quantity'], parseInt(e.target.value) || 0)} className="text-xs" />
                                                    <Input type="number" placeholder="₪" value={allocation.extras?.child_sharing_bed?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'child_sharing_bed', 'price'], parseFloat(e.target.value) || 0)} className="text-xs" />
                                                  </div>
                                                </div>
                                              </div>
                                              <div className="grid grid-cols-2 gap-3 mt-3">
                                                <div className="flex items-center gap-2 p-2 bg-amber-50 rounded">
                                                  <Switch
                                                    checked={allocation.extras?.late_checkout?.enabled || false}
                                                    onCheckedChange={(checked) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'late_checkout', 'enabled'], checked)} />
                                                  <Label className="text-xs">צ'ק אאוט מאוחר</Label>
                                                  {allocation.extras?.late_checkout?.enabled &&
                                                    <Input type="number" placeholder="מחיר" value={allocation.extras?.late_checkout?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'late_checkout', 'price'], parseFloat(e.target.value) || 0)} className="w-20 text-xs" />
                                                  }
                                                </div>
                                                <div className="flex items-center gap-2 p-2 bg-pink-50 rounded">
                                                  <Switch
                                                    checked={allocation.extras?.baby_crib?.enabled || false}
                                                    onCheckedChange={(checked) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'baby_crib', 'enabled'], checked)} />
                                                  <Label className="text-xs">עריסה</Label>
                                                  {allocation.extras?.baby_crib?.enabled &&
                                                    <Input type="number" placeholder="מחיר" value={allocation.extras?.baby_crib?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'group_allocations', gIndex, 'extras', 'baby_crib', 'price'], parseFloat(e.target.value) || 0)} className="w-20 text-xs" />
                                                  }
                                                </div>
                                              </div>
                                            </div>

                                            {/* סיכום להרכב */}
                                            <div className="mt-3 pt-3 border-t">
                                              <div className="flex justify-between items-center">
                                                <span className="text-sm font-semibold">סה"כ עבור הרכב זה:</span>
                                                <div className="text-left">
                                                  <div className="text-xs text-gray-500">עלות NET: ฿{calculateGroupAllocationNetTotal(allocation, nights).toLocaleString()}</div>
                                                  <div className="text-lg font-bold text-green-600">฿{calculateGroupAllocationTotal(allocation, nights).toLocaleString()}</div>
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                  </div>

                                  {/* הערות למלון */}
                                  <div className="mt-4 bg-yellow-50 p-4 rounded-lg border-2 border-yellow-300">
                                    <Label className="text-sm font-semibold text-yellow-800 mb-2 block">הערות למלון (יוצגו ללקוח)</Label>
                                    <Textarea 
                                      placeholder="הערות מיוחדות שיוצגו ללקוח בהצעת המחיר..."
                                      value={hotel.agent_notes || ''}
                                      onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'agent_notes'], e.target.value)}
                                      rows={3}
                                      className="bg-white border-yellow-200"
                                    />
                                  </div>

                                  <div className="mt-3">
                                    <Label>השוואת מחירים</Label>
                                  </div>
                                  <div className="flex gap-2">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="w-1/4 bg-blue-600 hover:bg-blue-700 text-white border-blue-600"
                                      onClick={() => {
                                        const checkIn = dest.check_in;
                                        const checkOut = dest.check_out;
                                        const hotelName = encodeURIComponent(hotel.hotel_name);
                                        const bookingUrl = `https://www.booking.com/searchresults.html?ss=${hotelName}&checkin=${checkIn}&checkout=${checkOut}`;
                                        window.open(bookingUrl, '_blank');
                                      }}
                                    >
                                      <ExternalLink className="w-4 h-4 ml-2" />
                                      Booking.com
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="w-1/4 bg-orange-600 hover:bg-orange-700 text-white border-orange-600"
                                      onClick={() => {
                                        const checkIn = dest.check_in;
                                        const checkOut = dest.check_out;
                                        const hotelName = encodeURIComponent(hotel.hotel_name + ' agoda');
                                        const googleSearchUrl = `https://www.google.com/search?q=${hotelName}+${checkIn}+${checkOut}`;
                                        window.open(googleSearchUrl, '_blank');
                                      }}
                                    >
                                      <ExternalLink className="w-4 h-4 ml-2" />
                                      Agoda.com
                                    </Button>
                                  </div>

                                  {/* תוספות - מוסתר אם יש group_allocations */}
                                  {!hotel.group_allocations && hotel.extras &&
                              <div className="mt-4">
                                      <h4 className="font-semibold text-gray-800 mb-2">תוספות: שירותים נוספים</h4>
                                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                          <Label>מיטה נוספת למבוגר</Label>
                                          <div className="flex gap-2">
                                            <Input type="number" placeholder="כמות" value={hotel.extras?.extra_bed_adult?.quantity || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'extra_bed_adult', 'quantity'], parseInt(e.target.value) || 0)} />
                                            <Input type="number" placeholder="מחיר" value={hotel.extras?.extra_bed_adult?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'extra_bed_adult', 'price'], parseFloat(e.target.value) || 0)} />
                                          </div>
                                        </div>
                                        <div>
                                          <Label>מיטה נוספת לילד</Label>
                                          <div className="flex gap-2">
                                            <Input type="number" placeholder="כמות" value={hotel.extras?.extra_bed_child?.quantity || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'extra_bed_child', 'quantity'], parseInt(e.target.value) || 0)} />
                                            <Input type="number" placeholder="מחיר" value={hotel.extras?.extra_bed_child?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'extra_bed_child', 'price'], parseFloat(e.target.value) || 0)} />
                                          </div>
                                        </div>
                                        <div>
                                          <Label>ילד חולק מיטה</Label>
                                          <div className="flex gap-2">
                                            <Input type="number" placeholder="כמות" value={hotel.extras?.child_sharing_bed?.quantity || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'child_sharing_bed', 'quantity'], parseInt(e.target.value) || 0)} />
                                            <Input type="number" placeholder="מחיר" value={hotel.extras?.child_sharing_bed?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'child_sharing_bed', 'price'], parseFloat(e.target.value) || 0)} />
                                          </div>
                                        </div>
                                      </div>
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                        <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                          <Switch
                                            checked={hotel.extras?.late_checkout?.enabled || false}
                                            onCheckedChange={(checked) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'late_checkout', 'enabled'], checked)}
                                            className="data-[state=checked]:bg-amber-600 data-[state=unchecked]:bg-gray-800" />
                                          <Label className="font-medium text-amber-800">צ'ק אאוט מאוחר</Label>
                                          {hotel.extras?.late_checkout?.enabled &&
                                            <Input type="number" placeholder="מחיר" value={hotel.extras?.late_checkout?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'late_checkout', 'price'], parseFloat(e.target.value) || 0)} className="w-24" />
                                          }
                                        </div>
                                        <div className="flex items-center gap-3 p-3 bg-pink-50 border border-pink-200 rounded-lg">
                                          <Switch
                                            checked={hotel.extras?.baby_crib?.enabled || false}
                                            onCheckedChange={(checked) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'baby_crib', 'enabled'], checked)}
                                            className="data-[state=checked]:bg-pink-600 data-[state=unchecked]:bg-gray-800" />
                                          <Label className="font-medium text-pink-800">עריסה לתינוק</Label>
                                          {hotel.extras?.baby_crib?.enabled &&
                                            <Input type="number" placeholder="מחיר" value={hotel.extras?.baby_crib?.price || 0} onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'extras', 'baby_crib', 'price'], parseFloat(e.target.value) || 0)} className="w-24" />
                                          }
                                        </div>
                                      </div>
                                      
                                      <div className="mt-4">
                                        <Label>הערות למלון (יוצגו ללקוח)</Label>
                                        <Textarea 
                                          placeholder="הערות מיוחדות שיוצגו ללקוח בהצעת המחיר..."
                                          value={hotel.agent_notes || ''}
                                          onChange={(e) => updateNestedField(['destinations', destIndex, 'hotels', hIndex, 'agent_notes'], e.target.value)}
                                          rows={2}
                                          className="mt-1" />
                                      </div>
                                    </div>
                              }
                                </CardContent>
                              </Card>
                          )}
                          </div>
                        </div>

                        {/* אטרקציות */}
                        <div className="mb-8">
                          <div className="flex items-center justify-between mb-4">
                            <h4 className="text-lg font-semibold flex items-center gap-2">
                              <Sparkles className="w-5 h-5" />
                              אטרקציות ({(dest.attractions || []).length})
                            </h4>
                          </div>
                          <AttractionMultiSelect destinationId={dest.id} />

                          <div className="space-y-4 mt-4">
                            {(dest.attractions || []).map((attraction, aIndex) =>
                          <Card key={aIndex} className="border-gray-200">
                                <CardContent className="p-4">
                                  <div className="flex justify-between items-start mb-3">
                                    <h5 className="font-semibold">{attraction.attraction_name}</h5>
                                    <Button variant="ghost" size="sm" onClick={() => removeItem(dest.id, 'attractions', aIndex)}>
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>

                                  {/* פירוט לפי הרכבים */}
                                  <div className="space-y-3">
                                    {(attraction.group_allocations || []).map((allocation, gIndex) => {
                                      const groupInfo = formData.participant_groups?.find(g => g.id === allocation.group_id);
                                      return (
                                        <div key={gIndex} className="bg-purple-50 p-3 rounded-lg border border-purple-200">
                                          <div className="flex justify-between items-center mb-2">
                                            <h6 className="font-semibold text-purple-800 flex items-center gap-2">
                                              <UsersIcon className="w-4 h-4" />
                                              {groupInfo?.name || `הרכב ${gIndex + 1}`}
                                            </h6>
                                            <Button 
                                              type="button"
                                              variant="ghost" 
                                              size="sm"
                                              onClick={() => {
                                                const newAllocations = attraction.group_allocations.filter((_, idx) => idx !== gIndex);
                                                updateNestedField(['destinations', destIndex, 'attractions', aIndex, 'group_allocations'], newAllocations);
                                              }}
                                              className="text-red-500 hover:text-red-700"
                                            >
                                              <Trash2 className="w-4 h-4" />
                                            </Button>
                                          </div>
                                          <div className="grid grid-cols-3 gap-3 mb-2">
                                            <div>
                                              <Label className="text-xs">מבוגרים</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.adults || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'attractions', aIndex, 'group_allocations', gIndex, 'adults'], parseInt(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">ילדים</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.children || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'attractions', aIndex, 'group_allocations', gIndex, 'children'], parseInt(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">תינוקות</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.infants || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'attractions', aIndex, 'group_allocations', gIndex, 'infants'], parseInt(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                          </div>
                                          <div className="grid grid-cols-3 gap-3 mb-2">
                                            <div>
                                              <Label className="text-xs">מחיר למבוגר (฿)</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.price_per_adult || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'attractions', aIndex, 'group_allocations', gIndex, 'price_per_adult'], parseFloat(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">מחיר לילד (฿)</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.price_per_child || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'attractions', aIndex, 'group_allocations', gIndex, 'price_per_child'], parseFloat(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">מחיר לתינוק (฿)</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.price_per_infant || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'attractions', aIndex, 'group_allocations', gIndex, 'price_per_infant'], parseFloat(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                          </div>
                                          <div className="pt-2 border-t border-purple-300">
                                            <div className="flex justify-between items-center">
                                              <span className="text-sm font-semibold">סה"כ הרכב:</span>
                                              <span className="text-lg font-bold text-purple-600">
                                                ฿{(
                                                  (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                                                  (allocation.children || 0) * (allocation.price_per_child || 0) +
                                                  (allocation.infants || 0) * (allocation.price_per_infant || 0)
                                                ).toLocaleString()}
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </CardContent>
                              </Card>
                          )}
                          </div>
                        </div>

                        {/* טיסות - עם תאריך נפרד */}
                        <Card className="shadow-md border-0">
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                              <Plane className="w-5 h-5 text-purple-600" />
                              טיסות ({(dest.flights || []).length})
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            {(dest.flights || []).map((flight, fIndex) =>
                          <Card key={fIndex} className="mb-4 border border-gray-200">
                                <CardContent className="p-4">
                                  <div className="flex justify-between items-start mb-3">
                                    <h5 className="font-semibold">טיסה #{fIndex + 1}</h5>
                                    <Button variant="ghost" size="sm" onClick={() => removeItem(dest.id, 'flights', fIndex)}>
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                    <div>
                                      <Label>חברת תעופה</Label>
                                      <Select
                                    value={flight.airline}
                                    onValueChange={(value) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'airline'], value)}>
                                        <SelectTrigger><SelectValue placeholder="בחר חברה" /></SelectTrigger>
                                        <SelectContent>
                                          {(airlineOptions || []).map((airline) =>
                                      <SelectItem key={airline} value={airline}>{airline}</SelectItem>
                                      )}
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <div>
                                      <Label>מספר טיסה</Label>
                                      <Input
                                    placeholder="מספר טיסה"
                                    value={flight.flight_number || ''}
                                    onChange={(e) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'flight_number'], e.target.value)} />
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                    <div>
                                      <Label>נתיב</Label>
                                      <Input
                                    placeholder="נתיב (לדוגמא: תל אביב - בנגקוק)"
                                    value={flight.route || ''}
                                    onChange={(e) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'route'], e.target.value)} />
                                    </div>
                                    <div>
                                      <Label>תאריך טיסה</Label>
                                      <Popover>
                                        <PopoverTrigger asChild>
                                          <Button variant="outline" className="w-full justify-start">
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {flight.date ? format(parseISO(flight.date), 'dd/MM/yy') : "בחר תאריך"}
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                          <Calendar
                                        mode="single"
                                        selected={flight.date ? parseISO(flight.date) : undefined}
                                        onSelect={(date) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'date'], format(date, 'yyyy-MM-dd'))} />
                                        </PopoverContent>
                                      </Popover>
                                    </div>
                                  </div>

                                  {/* פירוט לפי הרכבים */}
                                  <div className="space-y-3 mt-4">
                                    <h6 className="font-semibold text-sm">פירוט נוסעים לפי הרכבים:</h6>
                                    {(flight.group_allocations || []).map((allocation, gIndex) => {
                                      const groupInfo = formData.participant_groups?.find(g => g.id === allocation.group_id);
                                      return (
                                        <div key={gIndex} className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                                          <div className="flex justify-between items-center mb-2">
                                            <h6 className="font-semibold text-blue-800 flex items-center gap-2">
                                              <UsersIcon className="w-4 h-4" />
                                              {groupInfo?.name || `הרכב ${gIndex + 1}`}
                                            </h6>
                                          </div>
                                          <div className="grid grid-cols-3 gap-3 mb-2">
                                            <div>
                                              <Label className="text-xs">מבוגרים</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.adults || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'group_allocations', gIndex, 'adults'], parseInt(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">ילדים</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.children || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'group_allocations', gIndex, 'children'], parseInt(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">תינוקות</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.infants || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'group_allocations', gIndex, 'infants'], parseInt(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                          </div>
                                          <div className="grid grid-cols-3 gap-3 mb-2">
                                            <div>
                                              <Label className="text-xs">מחיר למבוגר (฿)</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.price_per_adult || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'group_allocations', gIndex, 'price_per_adult'], parseFloat(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">מחיר לילד (฿)</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.price_per_child || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'group_allocations', gIndex, 'price_per_child'], parseFloat(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">מחיר לתינוק (฿)</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.price_per_infant || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'flights', fIndex, 'group_allocations', gIndex, 'price_per_infant'], parseFloat(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                          </div>
                                          <div className="pt-2 border-t border-blue-300">
                                            <div className="flex justify-between items-center">
                                              <span className="text-sm font-semibold">סה"כ הרכב:</span>
                                              <span className="text-lg font-bold text-blue-600">
                                                ฿{(
                                                  (allocation.adults || 0) * (allocation.price_per_adult || 0) +
                                                  (allocation.children || 0) * (allocation.price_per_child || 0) +
                                                  (allocation.infants || 0) * (allocation.price_per_infant || 0)
                                                ).toLocaleString()}
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </CardContent>
                              </Card>
                          )}
                            <Button
                            type="button"
                            variant="outline"
                            onClick={() => addFlightToDestination(dest.id)}
                            className="w-full">
                              <Plane className="w-4 h-4 ml-2" />
                              הוסף טיסה
                            </Button>
                          </CardContent>
                        </Card>

                        {/* **הסעות חדש** */}
                        <div className="mb-8">
                          <div className="flex items-center justify-between mb-6">
                            <h4 className="text-xl font-bold flex items-center gap-3 text-gray-800">
                              <div className="bg-green-100 p-2 rounded-lg">
                                <Car className="w-6 h-6 text-green-600" />
                              </div>
                              הסעות ({(dest.transfers || []).length})
                            </h4>
                            <Button type="button" onClick={() => addTransferToDestination(dest.id)} variant="outline" className="border-green-300 text-green-700 hover:bg-green-50">
                              <Plus className="w-5 h-5 ml-2" />הוסף הסעה
                            </Button>
                          </div>

                          <div className="space-y-4">
                            {(dest.transfers || []).map((transfer, tIndex) =>
                          <Card key={tIndex} className="border-green-200 shadow-md">
                                <CardContent className="p-6">
                                  <div className="flex justify-between items-start mb-4">
                                    <h5 className="font-bold text-lg text-green-800">הסעה #{tIndex + 1}</h5>
                                    <Button variant="ghost" size="sm" onClick={() => removeItem(dest.id, 'transfers', tIndex)}>
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
                                    <div>
                                      <Label>נתיב נסיעה</Label>
                                      <Input
                                    value={transfer.route}
                                    onChange={(e) => updateNestedField(['destinations', destIndex, 'transfers', tIndex, 'route'], e.target.value)}
                                    placeholder="מ-ל נמל תעופה" />
                                    </div>
                                    <div>
                                      <Label>סוג רכב</Label>
                                      <Select
                                    value={transfer.vehicle_type}
                                    onValueChange={(value) => updateNestedField(['destinations', destIndex, 'transfers', tIndex, 'vehicle_type'], value)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="Private Car">רכב פרטי</SelectItem>
                                          <SelectItem value="Van">ואן</SelectItem>
                                          <SelectItem value="Bus">אוטובוס</SelectItem>
                                          <SelectItem value="Taxi">מונית</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <div>
                                      <Label>תאריך הסעה</Label>
                                      <Popover>
                                        <PopoverTrigger asChild>
                                          <Button variant="outline" className="w-full justify-start">
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {transfer.date ? format(parseISO(transfer.date), 'dd/MM/yy') : "בחר תאריך"}
                                          </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-auto p-0">
                                          <Calendar
                                        mode="single"
                                        selected={transfer.date ? parseISO(transfer.date) : undefined}
                                        onSelect={(date) => updateNestedField(['destinations', destIndex, 'transfers', tIndex, 'date'], format(date, 'yyyy-MM-dd'))} />
                                        </PopoverContent>
                                      </Popover>
                                    </div>
                                  </div>

                                  {/* פירוט לפי הרכבים */}
                                  <div className="space-y-3 mt-4">
                                    <h6 className="font-semibold text-sm">פירוט נוסעים לפי הרכבים:</h6>
                                    {(transfer.group_allocations || []).map((allocation, gIndex) => {
                                      const groupInfo = formData.participant_groups?.find(g => g.id === allocation.group_id);
                                      return (
                                        <div key={gIndex} className="bg-green-50 p-3 rounded-lg border border-green-200">
                                          <div className="flex justify-between items-center mb-2">
                                            <h6 className="font-semibold text-green-800 flex items-center gap-2">
                                              <UsersIcon className="w-4 h-4" />
                                              {groupInfo?.name || `הרכב ${gIndex + 1}`}
                                            </h6>
                                          </div>
                                          <div className="grid grid-cols-3 gap-3 mb-2">
                                            <div>
                                              <Label className="text-xs">מבוגרים</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.adults || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'transfers', tIndex, 'group_allocations', gIndex, 'adults'], parseInt(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">ילדים</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.children || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'transfers', tIndex, 'group_allocations', gIndex, 'children'], parseInt(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-xs">תינוקות</Label>
                                              <Input 
                                                type="number" 
                                                value={allocation.infants || 0}
                                                onChange={(e) => updateNestedField(['destinations', destIndex, 'transfers', tIndex, 'group_allocations', gIndex, 'infants'], parseInt(e.target.value) || 0)}
                                                className="text-sm"
                                              />
                                            </div>
                                          </div>
                                          <div className="mb-2">
                                            <Label className="text-xs">מחיר להרכב זה (฿)</Label>
                                            <Input 
                                              type="number" 
                                              value={allocation.price_per_group || 0}
                                              onChange={(e) => updateNestedField(['destinations', destIndex, 'transfers', tIndex, 'group_allocations', gIndex, 'price_per_group'], parseFloat(e.target.value) || 0)}
                                              className="text-sm font-semibold"
                                            />
                                          </div>
                                          <div className="pt-2 border-t border-green-300">
                                            <div className="flex justify-between items-center">
                                              <span className="text-sm font-semibold">סה"כ הרכב:</span>
                                              <span className="text-lg font-bold text-green-600">
                                                ฿{(allocation.price_per_group || 0).toLocaleString()}
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </CardContent>
                              </Card>
                          )}
                          </div>
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Collapsible>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>הערות ופרטים נוספים</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="notes">הערות פנימיות ומידע ללקוח</Label>
                <Textarea id="notes" value={formData.notes} onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))} rows={4} />
              </div>
              <div>
                <Label htmlFor="valid_until">ההצעה בתוקף עד</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start">
                      {formData.valid_until ? format(parseISO(formData.valid_until), 'dd/MM/yyyy') : 'בחר תאריך'}
                      <CalendarIcon className="mr-auto h-4 w-4 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={formData.valid_until ? parseISO(formData.valid_until) : undefined}
                      onSelect={(date) => setFormData((p) => ({ ...p, valid_until: date ? format(date, 'yyyy-MM-dd') : null }))} />
                  </PopoverContent>
                </Popover>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onCancel}>ביטול</Button>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-700">
              <Save className="w-4 h-4 ml-2" />
              שמור הצעה
            </Button>
          </div>
        </form>
      </div>
    </div>);

}