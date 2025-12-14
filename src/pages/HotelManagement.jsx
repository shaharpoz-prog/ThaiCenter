export const isPublic = false;

import React, { useState, useEffect, useCallback } from "react";
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Edit, Trash2, Hotel as HotelIcon, AlertTriangle, Loader2, Search } from "lucide-react";
import HotelForm from "../components/management/HotelForm";

export default function HotelManagement() {
  const [hotels, setHotels] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingHotel, setEditingHotel] = useState(null);
  const [error, setError] = useState(null);
  const [isFixing, setIsFixing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [destinationFilter, setDestinationFilter] = useState("all");
  const [starFilter, setStarFilter] = useState("all");

  const syncHotelsToSuppliers = async () => {
    try {
      const [allHotels, allSuppliers] = await Promise.all([
        base44.entities.Hotel.list(),
        base44.entities.Supplier.list()
      ]);

      const suppliersToCreate = [];
      
      for (const hotel of allHotels) {
        const existingSupplier = allSuppliers.find(s => 
          s.name === hotel.name && s.type === 'hotel_chain'
        );
        
        if (!existingSupplier) {
          suppliersToCreate.push({
            name: hotel.name,
            type: 'hotel_chain',
            contact_person: '',
            email: hotel.contact_info?.email || hotel.contact_info?.reservations_email || 'info@hotel.com',
            phone: hotel.contact_info?.phone || '',
            address: hotel.location || '',
            bank_details: {
              bank_name: '',
              branch_number: '',
              account_number: ''
            },
            is_active: true
          });
        }
      }

      if (suppliersToCreate.length > 0) {
        // Create suppliers one by one with delay to avoid rate limiting
        for (const supplier of suppliersToCreate) {
          try {
            await base44.entities.Supplier.create(supplier);
            await new Promise(resolve => setTimeout(resolve, 100));
          } catch (err) {
            console.error(`Failed to create supplier ${supplier.name}:`, err);
          }
        }
        console.log(`${suppliersToCreate.length} hotels synced to suppliers`);
      }
    } catch (error) {
      console.error("Error syncing hotels to suppliers:", error);
    }
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const allHotels = await base44.entities.Hotel.list('-created_date');
      await new Promise(resolve => setTimeout(resolve, 250));
      const allDestinations = await base44.entities.Destination.list();
      
      const hotelsToFix = allHotels.filter(h => h.destination_id && h.destination_id.startsWith('placeholder_'));

      if (hotelsToFix.length > 0) {
        setIsFixing(true);
        const updatePromises = hotelsToFix.map(hotel => {
          const destName = hotel.destination_id.replace('placeholder_', '').replace(/_/g, ' ');
          const targetDest = allDestinations.find(d => d.name.toLowerCase() === destName.toLowerCase());
          if (targetDest) {
            return base44.entities.Hotel.update(hotel.id, { destination_id: targetDest.id });
          }
          return Promise.resolve();
        });
        await Promise.all(updatePromises);
        setIsFixing(false);
      }

      setHotels(allHotels);
      setDestinations(allDestinations);
      
      // Sync hotels to suppliers in background (don't wait)
      syncHotelsToSuppliers().catch(err => console.error('Background sync failed:', err));
      
    } catch (error) {
      console.error("Error loading data:", error);
      setError("שגיאת רשת. לא ניתן לטעון את רשימת המלונות.");
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = () => {
    setEditingHotel(null);
    setShowForm(true);
  };

  const handleEdit = (hotel) => {
    setEditingHotel(hotel);
    setShowForm(true);
  };

  const handleDelete = async (hotelId) => {
    if (window.confirm("Are you sure you want to delete this hotel?")) {
      try {
        await base44.entities.Hotel.delete(hotelId);
        loadData();
      } catch (error) {
        console.error("Error deleting hotel:", error);
        setError("שגיאה במחיקת המלון. אנא נסה שוב.");
      }
    }
  };

  const handleSave = async (hotelData) => {
    setError(null); 
    try {
      if (editingHotel) {
        await base44.entities.Hotel.update(editingHotel.id, hotelData);
      } else {
        await base44.entities.Hotel.create(hotelData);
        
        // Add hotel to suppliers automatically
        await base44.entities.Supplier.create({
          name: hotelData.name,
          type: 'hotel_chain',
          contact_person: '',
          email: hotelData.contact_info?.email || hotelData.contact_info?.reservations_email || 'info@hotel.com',
          phone: hotelData.contact_info?.phone || '',
          address: hotelData.location || '',
          bank_details: {
            bank_name: '',
            branch_number: '',
            account_number: ''
          },
          is_active: true
        });
      }
      setShowForm(false);
      setEditingHotel(null);
      loadData();
    } catch (error) {
      console.error("Error saving hotel:", error);
      setError("שגיאה בשמירת המלון. אנא נסה שוב.");
    }
  };
  
  const getDestinationName = (id) => {
      const dest = destinations.find(d => d.id === id);
      return dest ? dest.name : 'לא משויך';
  };

  if (showForm) {
    return (
      <HotelForm
        hotel={editingHotel}
        destinations={destinations}
        onSave={handleSave}
        onCancel={() => setShowForm(false)}
      />
    );
  }

  if (error) {
      return (
            <div className="flex flex-col items-center justify-center min-h-screen text-center p-4">
                <AlertTriangle className="w-16 h-16 text-red-500 mb-4" />
                <h2 className="text-2xl font-bold mb-2">שגיאה בטעינת הנתונים</h2>
                <p className="text-gray-600 mb-4">{error}</p>
                <Button onClick={loadData}>
                    נסה שוב
                </Button>
            </div>
      );
  }

  return (
    <div className="p-8 bg-gray-50/50 min-h-screen" dir="rtl">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg bg-teal-100 flex items-center justify-center">
                <HotelIcon className="w-6 h-6 text-[var(--primary)]" />
              </div>
              <div>
                  <h1 className="text-3xl font-bold text-gray-900 font-heading">Hotel Management</h1>
                  <p className="text-gray-600">Manage all hotels in the system.</p>
              </div>
          </div>
          <Button onClick={handleCreate} className="bg-[var(--primary)] hover:bg-[var(--primary)]/90">
            <Plus className="w-4 h-4 ml-2" />
            Add Hotel
          </Button>
        </div>

        {isFixing && (
            <div className="mb-4 p-4 bg-blue-100 text-blue-800 rounded-lg flex items-center gap-3">
                <Loader2 className="animate-spin w-5 h-5" />
                <span>מבצע סנכרון אוטומטי למלונות חדשים...</span>
            </div>
        )}

        <Card className="shadow-md border-0 mb-4">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute right-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="חיפוש מלון..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pr-10 text-right"
                />
              </div>
              <Select value={destinationFilter} onValueChange={setDestinationFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="סנן לפי יעד" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">כל היעדים</SelectItem>
                  {destinations.map(dest => (
                    <SelectItem key={dest.id} value={dest.id}>{dest.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={starFilter} onValueChange={setStarFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="סנן לפי כוכבים" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">כל הדירוגים</SelectItem>
                  <SelectItem value="5">5 כוכבים</SelectItem>
                  <SelectItem value="4">4 כוכבים</SelectItem>
                  <SelectItem value="3">3 כוכבים</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-md border-0">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hotel Name</TableHead>
                  <TableHead>Destination</TableHead>
                  <TableHead>Stars</TableHead>
                  <TableHead>Price Range</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan="5" className="text-center h-24">Loading...</TableCell></TableRow>
                ) : (
                  hotels.filter(hotel => {
                    const matchesSearch = hotel.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      getDestinationName(hotel.destination_id)?.toLowerCase().includes(searchTerm.toLowerCase());
                    const matchesDestination = destinationFilter === "all" || hotel.destination_id === destinationFilter;
                    const matchesStar = starFilter === "all" || hotel.star_rating === Number(starFilter);
                    return matchesSearch && matchesDestination && matchesStar;
                  }).map((hotel) => (
                    <TableRow key={hotel.id} className="hover:bg-gray-50">
                      <TableCell className="font-medium">{hotel.name}</TableCell>
                      <TableCell>{getDestinationName(hotel.destination_id)}</TableCell>
                      <TableCell>{hotel.star_rating}</TableCell>
                      <TableCell>{hotel.price_range}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(hotel)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600" onClick={() => handleDelete(hotel.id)}>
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