import { differenceInDays, parseISO, startOfDay, format } from 'date-fns';

/**
 * מחשב את המחיר הסופי עם הנחות Early Bird ו-Minimum Nights
 * 
 * @param {Object} pricingRecord - רשומת התמחור מה-HotelPricing
 * @param {string} checkInDate - תאריך צ'ק-אין (YYYY-MM-DD)
 * @param {number} numberOfNights - מספר הלילות
 * @returns {Object} - { netPrice, salePrice, appliedDiscounts, extraCharges }
 */
export function calculatePriceWithDiscounts(pricingRecord, checkInDate, numberOfNights) {
    if (!pricingRecord || !checkInDate) {
        return {
            netPrice: pricingRecord?.net_price_per_night || 0,
            salePrice: pricingRecord?.sale_price_per_night || 0,
            appliedDiscounts: [],
            extraCharges: pricingRecord?.extra_charges || {}
        };
    }

    let finalNetPrice = pricingRecord.net_price_per_night || 0;
    let finalSalePrice = pricingRecord.sale_price_per_night || 0;
    const appliedDiscounts = [];

    // **אם זה מבצע - לא מחילים הנחות נוספות!**
    if (pricingRecord.price_type === 'promotion' || pricingRecord.price_type === 'limited_time_promotion') {
        console.log('🎉 This is a promotion - no additional discounts applied');
        console.log('  Promotion:', pricingRecord.promotion_name || 'Unnamed');
        console.log('  NET price:', finalNetPrice);
        console.log('  SALE price:', finalSalePrice);
        
        return {
            netPrice: finalNetPrice,
            salePrice: finalSalePrice,
            appliedDiscounts: [{
                type: 'promotion',
                description: pricingRecord.promotion_name || 'מבצע מיוחד',
                amount: 0
            }],
            extraCharges: pricingRecord.extra_charges || {},
            originalNetPrice: pricingRecord.net_price_per_night,
            originalSalePrice: pricingRecord.sale_price_per_night
        };
    }

    // חישוב כמה ימים לפני הצ'ק-אין - normalize לתאריך בלבד (ללא שעות)
    const today = startOfDay(new Date());
    const checkIn = startOfDay(parseISO(checkInDate));
    const daysUntilCheckIn = differenceInDays(checkIn, today);

    console.log('💰 Calculating discounts:');
    console.log('  Today:', format(today, 'yyyy-MM-dd'));
    console.log('  Check-in date:', format(checkIn, 'yyyy-MM-dd'));
    console.log('  Days until check-in:', daysUntilCheckIn);
    console.log('  Number of nights:', numberOfNights);
    console.log('  Original NET price:', finalNetPrice);
    console.log('  Early Bird settings:', pricingRecord.early_bird_discount);
    console.log('  Minimum Nights settings:', pricingRecord.minimum_nights_discount);

    let discountAppliedToExtras = false;
    let discountPercentageForExtras = 0;

    // בדיקת Early Bird Discounts - תמיכה במספר רמות
    const earlyBirdOptions = pricingRecord.early_bird_discounts || 
                            (pricingRecord.early_bird_discount ? [pricingRecord.early_bird_discount] : []);
    
    console.log('🎯 Checking Early Bird discounts:', {
        availableOptions: earlyBirdOptions,
        daysUntilCheckIn: daysUntilCheckIn
    });

    if (earlyBirdOptions.length > 0) {
        // מיין לפי days_before_checkin בסדר יורד (הגבוה ביותר קודם)
        const sortedOptions = [...earlyBirdOptions].sort((a, b) => 
            (b.days_before_checkin || 0) - (a.days_before_checkin || 0)
        );
        
        // מצא את ההנחה הטובה ביותר שהלקוח זכאי לה
        let bestDiscount = null;
        for (const option of sortedOptions) {
            if (daysUntilCheckIn >= option.days_before_checkin) {
                bestDiscount = option;
                break; // לוקחים את הראשון (הגבוה ביותר) שהלקוח זכאי לו
            }
        }
        
        console.log('🎯 Best eligible Early Bird:', bestDiscount);
        
        if (bestDiscount) {
            if (bestDiscount.discount_percentage) {
                const discountAmount = finalNetPrice * (bestDiscount.discount_percentage / 100);
                finalNetPrice -= discountAmount;
                appliedDiscounts.push({
                    type: 'early_bird',
                    description: `Early Bird ${bestDiscount.days_before_checkin} ימים`,
                    percentage: bestDiscount.discount_percentage,
                    amount: discountAmount
                });
                
                if (bestDiscount.applies_to_extras !== false) {
                    discountAppliedToExtras = true;
                    discountPercentageForExtras = bestDiscount.discount_percentage;
                }
                
                console.log(`  ✅ Applied Early Bird ${bestDiscount.discount_percentage}% discount`);
            } else if (bestDiscount.discount_amount) {
                finalNetPrice -= bestDiscount.discount_amount;
                appliedDiscounts.push({
                    type: 'early_bird',
                    description: `Early Bird ${bestDiscount.days_before_checkin} ימים`,
                    amount: bestDiscount.discount_amount
                });
                console.log(`  ✅ Applied Early Bird ฿${bestDiscount.discount_amount} discount`);
            }
        } else {
            const minDays = Math.min(...sortedOptions.map(o => o.days_before_checkin || 999));
            console.log(`  ⏰ No Early Bird applicable (minimum ${minDays} days required, have ${daysUntilCheckIn})`);
        }
    }

    // בדיקת Minimum Nights Discount
    if (pricingRecord.minimum_nights_discount && !discountAppliedToExtras) {
        const minNights = pricingRecord.minimum_nights_discount;
        
        if (numberOfNights >= minNights.minimum_nights) {
            if (minNights.discount_percentage) {
                const discountAmount = finalNetPrice * (minNights.discount_percentage / 100);
                finalNetPrice -= discountAmount;
                appliedDiscounts.push({
                    type: 'minimum_nights',
                    description: `${minNights.minimum_nights} לילות ומעלה`,
                    percentage: minNights.discount_percentage,
                    amount: discountAmount
                });
                
                // שמור אם ההנחה חלה על תוספות
                if (minNights.applies_to_extras !== false) {
                    discountAppliedToExtras = true;
                    discountPercentageForExtras = minNights.discount_percentage;
                }
                
                console.log(`  ✅ Applied Minimum Nights ${minNights.discount_percentage}% discount`);
            } else if (minNights.discount_amount) {
                finalNetPrice -= minNights.discount_amount;
                appliedDiscounts.push({
                    type: 'minimum_nights',
                    description: `${minNights.minimum_nights} לילות ומעלה`,
                    amount: minNights.discount_amount
                });
                console.log(`  ✅ Applied Minimum Nights ฿${minNights.discount_amount} discount`);
            }
        } else {
            console.log(`  ⏰ Minimum Nights not applicable (need ${minNights.minimum_nights} nights, have ${numberOfNights})`);
        }
    }

    // חישוב מחיר מכירה מעודכן (שומר על אותו מרווח רווח)
    const originalMargin = (pricingRecord.sale_price_per_night || 0) - (pricingRecord.net_price_per_night || 0);
    finalSalePrice = finalNetPrice + originalMargin;

    // חישוב מחירי תוספות עם הנחה
    const extraCharges = {};
    if (pricingRecord.extra_charges) {
        Object.keys(pricingRecord.extra_charges).forEach(key => {
            const originalPrice = pricingRecord.extra_charges[key] || 0;
            if (discountAppliedToExtras && discountPercentageForExtras > 0) {
                extraCharges[key] = originalPrice * (1 - discountPercentageForExtras / 100);
            } else {
                extraCharges[key] = originalPrice;
            }
        });
    }

    console.log('  Final NET price:', finalNetPrice);
    console.log('  Final SALE price:', finalSalePrice);
    console.log('  Extra charges (with discount):', extraCharges);
    console.log('  Applied discounts:', appliedDiscounts);

    return {
        netPrice: finalNetPrice,
        salePrice: finalSalePrice,
        appliedDiscounts,
        extraCharges,
        originalNetPrice: pricingRecord.net_price_per_night,
        originalSalePrice: pricingRecord.sale_price_per_night
    };
}

/**
 * מוצא את רשומת התמחור הטובה ביותר למלון ותאריכים
 * מתחשב ב-Early Bird ו-Minimum Nights
 * 
 * @param {Array} pricingRecords - כל רשומות התמחור
 * @param {string} hotelId - מזהה המלון
 * @param {string} roomType - סוג החדר
 * @param {string} checkIn - תאריך צ'ק-אין
 * @param {string} checkOut - תאריך צ'ק-אאוט
 * @returns {Object|null} - רשומת התמחור + מחירים מחושבים
 */
export function findBestPricing(pricingRecords, hotelId, roomType, checkIn, checkOut) {
    if (!pricingRecords || !hotelId || !roomType || !checkIn || !checkOut) {
        return null;
    }

    const checkInDate = parseISO(checkIn);
    const checkOutDate = parseISO(checkOut);
    const numberOfNights = differenceInDays(checkOutDate, checkInDate);

    // מצא את כל הרשומות הרלוונטיות
    const relevantPricing = pricingRecords.filter((p) => {
        const priceStart = parseISO(p.start_date);
        const priceEnd = parseISO(p.end_date);

        return p.hotel_id === hotelId &&
            p.room_type === roomType &&
            checkInDate >= priceStart &&
            checkOutDate <= priceEnd;
    });

    if (relevantPricing.length === 0) {
        return null;
    }

    // אם יש כמה רשומות, קח את זו עם המחיר הטוב ביותר (לאחר הנחות)
    let bestOption = null;
    let lowestPrice = Infinity;

    relevantPricing.forEach(record => {
        const calculated = calculatePriceWithDiscounts(record, checkIn, numberOfNights);
        if (calculated.netPrice < lowestPrice) {
            lowestPrice = calculated.netPrice;
            bestOption = {
                ...record,
                calculated
            };
        }
    });

    return bestOption;
}