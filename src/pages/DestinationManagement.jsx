export const isPublic = false;

import React, { useState, useEffect } from "react";
import { Destination } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Edit, Trash2, MapPin, AlertTriangle, Search } from "lucide-react";
import DestinationForm from "../components/management/DestinationForm";

export default function DestinationManagement() {
  const [destinations, setDestinations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingDestination, setEditingDestination] = useState(null);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [regionFilter, setRegionFilter] = useState("all");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    setError(null); // Clear previous errors
    try {
      const data = await Destination.list('-created_date');
      setDestinations(data);
    } catch (error) {
      console.error("Error loading destinations:", error);
      setError("שגיאת רשת. לא ניתן לטעון את רשימת היעדים.");
    }
    setIsLoading(false);
  };

  const handleCreate = () => {
    setEditingDestination(null);
    setShowForm(true);
  };

  const handleEdit = (destination) => {
    setEditingDestination(destination);
    setShowForm(true);
  };

  const handleDelete = async (destinationId) => {
    if (window.confirm("Are you sure you want to delete this destination?")) {
      try {
        await Destination.delete(destinationId);
        loadData();
      } catch (error) {
        console.error("Error deleting destination:", error);
        // Optionally set a specific error for deletion here if needed, 
        // but the current outline only focuses on loadData errors.
      }
    }
  };

  const handleSave = async (destinationData) => {
    try {
      if (editingDestination) {
        await Destination.update(editingDestination.id, destinationData);
      } else {
        await Destination.create(destinationData);
      }
      setShowForm(false);
      setEditingDestination(null);
      loadData();
    } catch (error) {
      console.error("Error saving destination:", error);
      // Optionally set a specific error for saving here if needed.
    }
  };

  if (showForm) {
    return (
      <DestinationForm
        destination={editingDestination}
        onSave={handleSave}
        onCancel={() => setShowForm(false)}
      />
    );
  }

  if (error) {
      return (
            <div className="flex flex-col items-center justify-center min-h-screen text-center p-4" dir="rtl">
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
    <div className="p-8 bg-gray-50 min-h-screen" dir="rtl">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
              <MapPin className="w-8 h-8 text-blue-600" />
              <div>
                  <h1 className="text-3xl font-bold text-gray-900">Destination Management</h1>
                  <p className="text-gray-600">Manage all travel destinations.</p>
              </div>
          </div>
          <Button onClick={handleCreate} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 ml-2" />
            Add Destination
          </Button>
          </div>

          <Card className="shadow-md border-0 mb-4">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute right-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="חיפוש יעד..."
                  className="pr-10 text-right"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Select value={regionFilter} onValueChange={setRegionFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="סנן לפי אזור" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">כל האזורים</SelectItem>
                  <SelectItem value="north">צפון</SelectItem>
                  <SelectItem value="northeast">צפון-מזרח</SelectItem>
                  <SelectItem value="central">מרכז</SelectItem>
                  <SelectItem value="east">מזרח</SelectItem>
                  <SelectItem value="south">דרום</SelectItem>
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
                  <TableHead>Destination Name</TableHead>
                  <TableHead>Region</TableHead>
                  <TableHead>Best Season</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan="4" className="text-center h-24">Loading...</TableCell></TableRow>
                ) : (
                  destinations
                    .filter(destination => {
                      const matchesSearch = destination.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                                          destination.description?.toLowerCase().includes(searchTerm.toLowerCase());
                      const matchesRegion = regionFilter === "all" || destination.region === regionFilter;
                      return matchesSearch && matchesRegion;
                    })
                    .map((destination) => (
                    <TableRow key={destination.id} className="hover:bg-gray-50">
                      <TableCell className="font-medium">{destination.name}</TableCell>
                      <TableCell>{destination.region}</TableCell>
                      <TableCell>{destination.best_season}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(destination)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600" onClick={() => handleDelete(destination.id)}>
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