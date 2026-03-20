import axios from 'axios';
import * as cheerio from 'cheerio';

export interface PageSection {
  title: string;
  heading: string;
  content: string;
}

const URLS = [
  'https://docs.docker.com/get-started/',
  'https://docs.docker.com/compose/',
  'https://docs.docker.com/reference/dockerfile/'
];

export async function scrapeDockerDocs(): Promise<PageSection[]> {
  const allSections: PageSection[] = [];

  for (const url of URLS) {
    try {
      const { data } = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8'
        }
      });
      const $ = cheerio.load(data);
      const title = $('h1').first().text().trim() || $('title').text().trim();
      
      const contentNodes = $('article').length ? $('article').find('h1, h2, h3, h4, p, li, pre, code') : 
                           $('main').length ? $('main').find('h1, h2, h3, h4, p, li, pre, code') : 
                           $('body').find('h1, h2, h3, h4, p, li, pre, code');

      let currentHeading = title;
      let currentContent: string[] = [];

      contentNodes.each((_, el: any) => {
        const tagName = el.name?.toLowerCase();
        let text = $(el).text().trim();
        text = text.replace(/\s+/g, ' ');

        if (!text) return;

        if (['h1', 'h2', 'h3', 'h4'].includes(tagName)) {
          if (currentContent.length > 0) {
            allSections.push({
              title,
              heading: currentHeading,
              content: currentContent.join('\n')
            });
            currentContent = [];
          }
          currentHeading = text;
        } else {
          if (!currentContent.includes(text)) {
            currentContent.push(text);
          }
        }
      });

      if (currentContent.length > 0) {
        allSections.push({
          title,
          heading: currentHeading,
          content: currentContent.join('\n')
        });
      }
    } catch (error: any) {
      console.error(`Failed to scrape ${url}:`, error.message);
    }
  }

  return allSections;
}
