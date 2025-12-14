import React, { useState, useEffect } from 'react';
import { HotelContract } from '@/api/entities';
import { HotelPricing } from '@/api/entities';
import { Hotel } from '@/api/entities';
import { Destination } from '@/api/entities';

// New imports for the refactored structure
import { useLanguage } from '../components/language/LanguageProvider';
import ContractUploadForm from '../components/pricing/ContractUploadForm';
import PricingManager from '../components/pricing/PricingManager';

export default function HotelPricingAI() {
  const { t, isRTL } = useLanguage();
  const [key, setKey] = useState(0);
  const [destinations, setDestinations] = useState([]);

  // Effect to load destination data when the component mounts
  useEffect(() => {
    const loadDestinations = async () => {
      try {
        const destinationsData = await Destination.list();
        setDestinations(destinationsData || []);
      } catch (e) {
        console.error("Failed to load destinations:", e);
        // In a real app, you might want to display an error to the user or handle it gracefully
      }
    };
    loadDestinations();
  }, []); // Empty dependency array means this runs once on mount

  // Function to refresh data, primarily by updating the key of PricingManager
  const refreshData = () => {
    setKey(prevKey => prevKey + 1);
  };

  return (
    <div className={`p-6 bg-white min-h-screen ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="space-y-8">
            <div>
                <ContractUploadForm
                    contractEntity={HotelContract}
                    itemEntity={Hotel}
                    itemType="hotel"
                    onUploadSuccess={refreshData}
                    title={t('uploadNewContract')}
                    itemNameLabel={t('hotel')}
                    selectItemPlaceholder={t('selectExistingHotel')}
                    addNewItemText={t('orAddNewHotel')}
                    newItemNamePlaceholder={t('newHotelName')}
                    destinations={destinations}
                />
            </div>
            <div>
                <PricingManager
                    key={key}
                    contractEntity={HotelContract}
                    pricingEntity={HotelPricing}
                    itemEntity={Hotel}
                    itemType="hotel"
                    title={t('uploadedContractsHistory')}
                />
            </div>
        </div>
    </div>
  );
}