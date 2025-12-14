export const isPublic = false;

import React, { useState, useEffect } from "react";
import { Attraction } from "@/api/entities";
import { Destination } from "@/api/entities";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Plus, Edit, Trash2, Sparkles, Search } from "lucide-react";
import AttractionForm from "../components/management/AttractionForm";

export default function AttractionManagement() {
  const [attractions, setAttractions] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingAttraction, setEditingAttraction] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [attractionsData, destinationsData] = await Promise.all([
        Attraction.list('-created_date'),
        Destination.list()
      ]);
      setAttractions(attractionsData);
      setDestinations(destinationsData);
    } catch (error) {
      console.error("Error loading data:", error);
    }
    setIsLoading(false);
  };

  const handleCreate = () => {
    setEditingAttraction(null);
    setShowForm(true);
  };

  const handleEdit = (attraction) => {
    setEditingAttraction(attraction);
    setShowForm(true);
  };

  const handleDelete = async (attractionId) => {
    if (window.confirm("Are you sure you want to delete this attraction?")) {
      try {
        await Attraction.delete(attractionId);
        loadData();
      } catch (error) {
        console.error("Error deleting attraction:", error);
      }
    }
  };

  const handleSave = async (attractionData) => {
    try {
      if (editingAttraction) {
        await Attraction.update(editingAttraction.id, attractionData);
      } else {
        await Attraction.create(attractionData);
      }
      setShowForm(false);
      setEditingAttraction(null);
      loadData();
    } catch (error) {
      console.error("Error saving attraction:", error);
    }
  };
  
  const getDestinationName = (id) => {
    const dest = destinations.find(d => d.id === id);
    return dest ? dest.name : 'Unknown';
  };

  if (showForm) {
    return (
      <AttractionForm
        attraction={editingAttraction}
        destinations={destinations}
        onSave={handleSave}
        onCancel={() => setShowForm(false)}
      />
    );
  }

  return (
    <div className="p-8 bg-gray-50 min-h-screen" dir="rtl">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
              <Sparkles className="w-8 h-8 text-blue-600" />
              <div>
                  <h1 className="text-3xl font-bold text-gray-900">ניהול אטרקציות</h1>
                  <p className="text-gray-600">נהל את כל האטרקציות והסיורים.</p>
              </div>
          </div>
          <Button onClick={handleCreate} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 ml-2" />
            הוסף אטרקציה
          </Button>
        </div>

        <div className="mb-4">
          <div className="relative w-64">
            <Search className="absolute right-3 top-3 h-4 w-4 text-gray-400" />
            <Input
              placeholder="חיפוש אטרקציה..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-10"
            />
          </div>
        </div>

        <Card className="shadow-md border-0">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>שם האטרקציה</TableHead>
                  <TableHead>יעד</TableHead>
                  <TableHead>סוג</TableHead>
                  <TableHead>מחיר (מבוגר)</TableHead>
                  <TableHead>מחיר (ילד)</TableHead>
                  <TableHead>פעולות</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan="6" className="text-center h-24">טוען...</TableCell></TableRow>
                ) : (
                  attractions.filter(attraction => 
                    attraction.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    getDestinationName(attraction.destination_id)?.toLowerCase().includes(searchTerm.toLowerCase())
                  ).map((attraction) => (
                    <TableRow key={attraction.id} className="hover:bg-gray-50">
                      <TableCell className="font-medium">{attraction.name}</TableCell>
                      <TableCell>{getDestinationName(attraction.destination_id)}</TableCell>
                      <TableCell>{attraction.type}</TableCell>
                      <TableCell>฿{attraction.price_adult?.toLocaleString()}</TableCell>
                      <TableCell>฿{attraction.price_child?.toLocaleString()}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(attraction)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-600" onClick={() => handleDelete(attraction.id)}>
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