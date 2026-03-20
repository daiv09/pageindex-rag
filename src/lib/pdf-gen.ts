import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { PageSection } from "./scraper.js";

export async function generateDockerPdf(sections: PageSection[]): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  const timesRomanFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const timesBoldFont = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

  let page = pdfDoc.addPage([595.28, 841.89]); // A4 size
  let { width, height } = page.getSize();
  let y = height - 50;
  const margin = 50;
  const fontSize = 10;
  const titleSize = 18;
  const headingSize = 14;

  const sanitizeText = (text: string) => {
    // Replace characters that are definitely not in WinAnsi or common problematic ones
    // Using a safe range or replacing specific symbols like ↩
    return text.replace(/[^\x20-\x7E\s\u00A0-\u00FF]/g, '');
  };

  page.drawText(sanitizeText("Docker Documentation - Consolidated"), {
    x: margin,
    y: y,
    size: titleSize,
    font: timesBoldFont,
    color: rgb(0, 0.4, 0.8),
  });
  y -= 30;

  for (const section of sections) {
    // Check if we need a new page for the heading
    if (y < 100) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = height - 50;
    }

    // Heading
    page.drawText(sanitizeText(`${section.title} > ${section.heading}`), {
      x: margin,
      y: y,
      size: headingSize,
      font: timesBoldFont,
      color: rgb(0.1, 0.1, 0.1),
    });
    y -= 20;

    // Content - Handle multiline text and wrap
    const maxWidth = width - 2 * margin;
    const contentBlocks = section.content.split('\n');
    
    for (const block of contentBlocks) {
      const sanitizedBlock = sanitizeText(block);
      if (!sanitizedBlock.trim()) {
        y -= 10;
        continue;
      }

      const words = sanitizedBlock.split(' ');
      let line = "";
      
      for (const word of words) {
        const testLine = line + word + " ";
        // widthOfTextAtSize can also fail with \n, but we split by \n above
        const testLineWidth = timesRomanFont.widthOfTextAtSize(testLine.trim(), fontSize);
        
        if (testLineWidth > maxWidth) {
          page.drawText(line.trim(), { x: margin, y: y, size: fontSize, font: timesRomanFont });
          line = word + " ";
          y -= 15;
          
          if (y < 50) {
            page = pdfDoc.addPage([595.28, 841.89]);
            y = height - 50;
          }
        } else {
          line = testLine;
        }
      }
      
      if (line) {
        page.drawText(line.trim(), { x: margin, y: y, size: fontSize, font: timesRomanFont });
        y -= 15;
      }
    }
    y -= 10; // Extra space between sections
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
