import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {exerciseR29Session} from './r29-session-browser.mjs';
const require=createRequire((process.env.CYCLOCOACH_PLAYWRIGHT??process.cwd())+'/package.json');
const {chromium}=require('playwright');
const browser=await chromium.launch({headless:true,...(process.env.CYCLOCOACH_CHROMIUM?{executablePath:process.env.CYCLOCOACH_CHROMIUM}:{}),args:['--no-sandbox']});
try{await exerciseR29Session(browser,fileURLToPath(new URL('../',import.meta.url)))}finally{await browser.close()}
