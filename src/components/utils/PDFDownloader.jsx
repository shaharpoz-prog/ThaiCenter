import React from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Component to download any React component as PDF
 * Uses backend function to generate PDF from HTML
 */
export default function PDFDownloader({ 
  children, 
  filename = 'document.pdf',
  buttonText = 'Download PDF',
  variant = 'outline',
  size = 'default',
  className = ''
}) {
  const [isGenerating, setIsGenerating] = React.useState(false);
  const contentRef = React.useRef(null);

  const handleDownload = async () => {
    if (!contentRef.current) return;
    
    setIsGenerating(true);
    
    try {
      // Get the HTML content to convert
      const htmlContent = `
        <!DOCTYPE html>
        <html dir="rtl" lang="he">
        <head>
          <meta charset="UTF-8">
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap');
            
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            
            body {
              font-family: 'Poppins', sans-serif;
              background: white;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            
            ${contentRef.current.querySelector('style')?.textContent || ''}
          </style>
        </head>
        <body>
          ${contentRef.current.innerHTML}
        </body>
        </html>
      `;
      
      // Call backend function to generate PDF
      const response = await fetch('/api/functions/generatePDF', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          html: htmlContent,
          filename
        })
      });
      
      const result = await response.json();
      
      if (result.success && result.file_url) {
        // Download the file
        const link = document.createElement('a');
        link.href = result.file_url;
        link.download = filename;
        link.click();
      } else {
        throw new Error(result.error || 'Failed to generate PDF');
      }
      
    } catch (error) {
      console.error('Error downloading PDF:', error);
      alert('שגיאה ביצירת הקובץ. נסה שוב.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      <Button
        onClick={handleDownload}
        disabled={isGenerating}
        variant={variant}
        size={size}
        className={className}
      >
        {isGenerating ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            מייצר PDF...
          </>
        ) : (
          <>
            <Download className="w-4 h-4 mr-2" />
            {buttonText}
          </>
        )}
      </Button>
      
      {/* Hidden content for PDF generation */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        <div ref={contentRef}>
          {children}
        </div>
      </div>
    </>
  );
}