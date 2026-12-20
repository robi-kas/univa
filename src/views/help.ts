import type { Lang } from '../i18n.ts';

type Doc = { title: string; desc: string; sections: [string, string][] };
export const HELP_KEYS = ['about', 'ordering', 'faq', 'terms', 'privacy'] as const;

/** These pages describe what the shop's site does. The owner and a lawyer should read the terms and privacy pages before launch. */
export const HELP: Record<(typeof HELP_KEYS)[number], Record<Lang, Doc>> = {
  about: {
    en: { title: "About UNIVA", desc: "UNIVA is an online clothing store in Hawassa, Sidama for women’s and men’s clothing, shoes, bags and accessories — delivered right to your door.", sections: [
      ["What we sell", "Clothes, shoes, bags and accessories. Each piece says whether it is brand new, like new, pre-loved or vintage."],
      ["Delivery-only online store", "We operate online from Hawassa with no walk-in physical shop. Choose your size, pay using your preferred bank or wallet, and we deliver straight to your address in Hawassa or across Ethiopia."]] },
    am: { title: "ስለ ዩኒቫ", desc: "ዩኒቫ በሐዋሳ፣ ሲዳማ የሚገኝ የሴቶችና የወንዶች ልብስ፣ ጫማ፣ ቦርሳና መዋቢያ የኦንላይን መደብር ነው — ቀጥታ ወደ አድራሻዎ ይደርሳል።", sections: [
      ["የምንሸጠው", "ልብስ፣ ጫማ፣ ቦርሳና መዋቢያ። እያንዳንዱ ዕቃ አዲስ፣ እንደ አዲስ፣ ያገለገለ ወይም ቪንቴጅ መሆኑ ተጽፏል።"],
      ["በማድረስ ብቻ የሚሠራ የኦንላይን ሱቅ", "ከሐዋሳ በኦንላይን ብቻ እንሠራለን፤ በአካል የሚጎበኝ ሱቅ የለንም። መጠንዎን ይምረጡ፣ በመረጡት ባንክ ይክፈሉ፤ በሐዋሳና በመላው ኢትዮጵያ ወደ አድራሻዎ እናደርሳለን።"]] },
  },
  ordering: {
    en: { title: "How to order", desc: "How to order from UNIVA: choose your option, pay with telebirr, CBE, or another Ethiopian bank, send the proof, and we confirm your order.", sections: [
      ["1. Fill your bag", "Open a piece you like, choose your size or option and press “Add to bag”."],
      ["2. Create your account", "Open your bag, and create an account with your name, phone number and a password. Then choose where you get news about your orders: Telegram or WhatsApp. Add your email too if you like: we use it when we cannot reach you there. After that, choose your region, city, and delivery address."],
      ["3. Pay with your bank or wallet", "The next page shows the total and our active bank/wallet accounts (telebirr, CBE, and more). We keep your pieces for 60 minutes. After paying, enter the transaction reference or receipt link and add a screenshot on the same page."],
      ["4. We confirm", "We verify the reference or receipt link directly with your bank/wallet. If it matches, your order is confirmed at once and sent to your Telegram or WhatsApp. Otherwise it shows “Payment pending” and our team checks it manually. We never ask for a PIN, a password or a code sent by SMS."]] },
    am: { title: "እንዴት እንደሚታዘዝ", desc: "ከዩኒቫ እንዴት እንደሚታዘዝ፦ ምርጫዎን ይምረጡ፣ በቴሌብር፣ CBE ወይም ሌላ ባንክ ይክፈሉ፣ ማረጋገጫውን ይላኩ፣ ትዕዛዝዎን እናረጋግጣለን።", sections: [
      ["1. ቦርሳዎን ይሙሉ", "የወደዱትን ይክፈቱ፣ መጠንዎን ወይም ምርጫዎን ይምረጡ፣ ከዚያ “ወደ ቦርሳ ጨምር” የሚለውን ይንኩ።"],
      ["2. መለያ ይክፈቱ", "ቦርሳዎን ከፍተው በስምዎ፣ በስልክዎና በይለፍ ቃል መለያ ይክፈቱ። ከዚያ ስለ ትዕዛዝዎ መልእክት የሚደርስዎትን ይምረጡ፦ ቴሌግራም ወይም ዋትስአፕ። ከፈለጉ ኢሜይልዎን ይጨምሩ። ከዚያ በኋላ ክልልዎን፣ ከተማዎንና የማድረሻ አድራሻዎን ይምረጡ።"],
      ["3. በመረጡት ባንክ ወይም ዋሌት ይክፈሉ", "ቀጣዩ ገጽ መጠኑንና የክፍያ ሂሳቦቻችንን (ቴሌብር፣ CBE እና ሌሎችም) ያሳያል። ዕቃዎቹን ለ60 ደቂቃ እናስቀምጥልዎታለን። ከከፈሉ በኋላ የግብይት ቁጥሩን ወይም የደረሰኝ ሊንኩን ያስገቡና ስክሪንሾቱን ይጨምሩ።"],
      ["4. እናረጋግጣለን", "የግብይት ቁጥሩን ወይም ሊንኩን ከባንኩ ጋር እናመሳክራለን። ክፍያው ትክክል ከሆነ ትዕዛዝዎ ወዲያው ተረጋግጦ በቴሌግራም ወይም በዋትስአፕ ይላክልዎታል። ካልተረጋገጠ “ክፍያ በመጠባበቅ ላይ” ይላል፤ እኛም ራሳችን እናየዋለን። ፒን፣ የይለፍ ቃል ወይም በኤስኤምኤስ የተላከ ኮድ በፍጹም አንጠይቅም።"]] },
  },
  faq: {
    en: { title: "Questions and answers", desc: "Answers about sizes, payment, delivery and changing or cancelling an order at UNIVA.", sections: [
      ["Do I need an account?", "To order, yes: your name, phone number and a password. Looking around needs none."],
      ["How do I follow my order?", "Open “Your account” on the site. If you connect Telegram there, every change also arrives in your Telegram by itself."],
      ["I forgot my password", "Press “Forgot your password?” on the sign-in page. If Telegram is connected, the link arrives there. If not, call the shop."],
      ["When do I pay?", "When you order, using telebirr, CBE, or any active bank/wallet listed at checkout. Delivery fee depends on your area and is shown where configured."],
      ["How much is delivery?", "It depends on where you are. It is not in the total; we tell you on Telegram or WhatsApp."],
      ["Is my piece kept for me?", "Yes, for 60 minutes while you pay, and from the moment you send the payment proof until we have checked it."],
      ["How do I change or cancel an order?", "Call the shop."],
      ["Will it fit me?", "The size is on every piece, and measurements are in the description where we have them. Ask us if you are not sure."]] },
    am: { title: "ጥያቄዎችና መልሶች", desc: "ስለ መጠን፣ ክፍያ፣ ማድረሻና ትዕዛዝ ስለመቀየር ወይም ስለመሰረዝ መልሶች።", sections: [
      ["መለያ ያስፈልገኛል?", "ለማዘዝ ያስፈልጋል፦ ስም፣ ስልክ ቁጥርና የይለፍ ቃል። ለመመልከት አያስፈልግም።"],
      ["ትዕዛዜን እንዴት እከታተላለሁ?", "በጣቢያው “የእርስዎ መለያ” የሚለውን ይክፈቱ። እዚያ ቴሌግራምን ካገናኙ እያንዳንዱ ለውጥ በራሱ በቴሌግራም ይደርስዎታል።"],
      ["የይለፍ ቃሌን ረሳሁ", "በመግቢያ ገጹ “የይለፍ ቃልዎን ረሱ?” የሚለውን ይንኩ። ቴሌግራም ከተገናኘ ሊንኩ እዚያ ይደርሳል። ካልተገናኘ ወደ ሱቁ ይደውሉ።"],
      ["መቼ ነው የምከፍለው?", "ሲያዙ በቴሌብር፣ CBE ወይም በማረጋገጫ ገጽ ላይ በተዘረዘሩት ባንኮች/ዋሌቶች። የማድረሻ ዋጋ እንደ አካባቢዎ ይለያያል።"],
      ["ማድረሻ ስንት ነው?", "እንደ ቦታው ይለያያል። በድምሩ ውስጥ የለም፤ በቴሌግራም ወይም በዋትስአፕ እንነግርዎታለን።"],
      ["ዕቃው ይያዝልኛል?", "አዎ፣ በሚከፍሉበት ጊዜ ለ60 ደቂቃ፤ ማረጋገጫውን ከላኩ በኋላ ደግሞ እስክናረጋግጥ ድረስ።"],
      ["ትዕዛዝ እንዴት እቀይራለሁ ወይም እሰርዛለሁ?", "ወደ ሱቁ ይደውሉ።"],
      ["ይሆነኛል?", "መጠኑ በእያንዳንዱ ዕቃ ላይ አለ፤ መለኪያ ካለን በመግለጫው ላይ ይገኛል። እርግጠኛ ካልሆኑ ይጠይቁን።"]] },
  },
  terms: {
    en: { title: "Terms of use", desc: "The rules for ordering from UNIVA: when an order counts, prices, payment and cancelling.", sections: [
      ["Orders", "An order counts once we have found your payment and confirmed the order."],
      ["Prices", "Prices are in Ethiopian birr and do not include delivery. If a price on the site is clearly a mistake, we tell you before confirming."],
      ["Payment", "You send the money to the shop yourself via telebirr, CBE, or another listed Ethiopian bank. The site does not debit your account. A screenshot alone is not proof of payment."],
      ["Condition", "Pre-loved and vintage pieces may show signs of wear. Read the description and look at the photos before you pay."],
      ["Cancelling", "If you paid and we cannot give you the piece, we return the money via the same bank or wallet you paid with. An order without payment is closed after two days."]] },
    am: { title: "የአጠቃቀም ደንቦች", desc: "ከዩኒቫ ለማዘዝ ደንቦች፦ ትዕዛዝ መቼ እንደሚጸና፣ ዋጋ፣ ክፍያና መሰረዝ።", sections: [
      ["ትዕዛዝ", "ትዕዛዝ የሚጸናው ክፍያዎን አግኝተን ስናረጋግጥ ነው።"],
      ["ዋጋ", "ዋጋ በኢትዮጵያ ብር ነው፤ ማድረሻን አይጨምርም። በጣቢያው ላይ ግልጽ የዋጋ ስህተት ካለ ከማረጋገጣችን በፊት እንነግርዎታለን።"],
      ["ክፍያ", "ገንዘቡን ራስዎ በቴሌብር፣ CBE ወይም ሌላ በተዘረዘረ ባንክ ለሱቁ ይልካሉ። ጣቢያው ከሂሳብዎ ገንዘብ አይቆርጥም። ስክሪንሾት ብቻውን የክፍያ ማረጋገጫ አይደለም።"],
      ["ሁኔታ", "ያገለገሉና ቪንቴጅ ልብሶች የመልበስ ምልክት ሊኖራቸው ይችላል። ከመክፈልዎ በፊት መግለጫውንና ፎቶዎቹን ይመልከቱ።"],
      ["መሰረዝ", "ከፍለው ዕቃውን መስጠት ካልቻልን ገንዘቡን በከፈሉበት ባንክ ወይም ዋሌት እንመልሳለን። ያልተከፈለ ትዕዛዝ ከሁለት ቀን በኋላ ይዘጋል።"]] },
  },
  privacy: {
    en: { title: "Privacy policy", desc: "What UNIVA stores when you order, who can see it and how to have it deleted.", sections: [
      ["What we store", "In your account: your name, phone number, password (scrambled, so nobody can read it), Telegram username or WhatsApp number, email if you give one and, when you connect Telegram, the number of that chat. With an order: delivery address, note and what you ordered. Also the transaction number and the screenshot you send. Nothing is stored about you if you only look around."],
      ["Who can see it", "Only the people who run the shop. A notice to the shop about your order may pass through Telegram, without your name, phone number, address or note; it may include the transaction reference. We send the transaction reference or receipt link to the bank or wallet’s official receipt page to verify the payment, and store the receiver, amount, time and partly hidden payer number when something does not match. What you ordered, its state and, once confirmed, your delivery address and day are sent to you through Telegram or WhatsApp, whichever you chose, or by email if we cannot reach you there. The page for your order shows what you ordered but not your phone number or address. Anyone you give its address to can open it."],
      ["Cookies", "One cookie remembers your bag and one remembers what you saved, for 60 days. A third keeps you signed in for 30 days. There are no advertising or tracking cookies, and no outside scripts."],
      ["Network addresses", "Your IP address is used in memory to stop abuse and is not written to the database. The company hosting the site may keep its own access logs."],
      ["Deleting your data", "Ask us, and we delete your account, your orders and their payment screenshots from the site. We keep the transaction number, without your name, so it cannot be used twice. Backups may hold copies for longer."]] },
    am: { title: "የግላዊነት መመሪያ", desc: "ሲያዙ ዩኒቫ ምን እንደሚይዝ፣ ማን እንደሚያየውና እንዴት እንደሚሰረዝ።", sections: [
      ["ምን እንይዛለን", "በመለያዎ፦ ስምዎን፣ ስልክዎን፣ የይለፍ ቃልዎን (ማንም እንዳያነበው ተቀይሮ)፣ የቴሌግራም ስምዎን ወይም የዋትስአፕ ቁጥርዎን፣ ከሰጡን ኢሜይልዎን፤ ቴሌግራምን ካገናኙ የዚያን ቻት ቁጥር። ከትዕዛዝ ጋር፦ የማድረሻ አድራሻዎን፣ ማስታወሻዎንና ያዘዙትን። እንዲሁም የላኩትን የግብይት ቁጥርና ስክሪንሾት። ዝም ብለው ከተመለከቱ ስለ እርስዎ ምንም አይያዝም።"],
      ["ማን ያያል", "ሱቁን የሚያስተዳድሩ ሰዎች ብቻ። ስለ ትዕዛዝዎ ለሱቁ የሚላክ ማሳወቂያ ያለ ስምዎ፣ ስልክዎ፣ አድራሻዎና ማስታወሻዎ በቴሌግራም ሊያልፍ ይችላል፤ የግብይት ቁጥሩን ሊይዝ ይችላል። ክፍያውን ለማረጋገጥ የግብይት ቁጥሩን ወይም የደረሰኝ ሊንኩን ወደ ባንኩ/ዋሌቱ ይፋዊ የደረሰኝ ገጽ እንልካለን። ያዘዙት፣ ያለበት ሁኔታና ከተረጋገጠ በኋላ የማድረሻ አድራሻዎና ቀኑ በመረጡት በቴሌግራም ወይም በዋትስአፕ ይላክልዎታል፤ እዚያ ካላገኘንዎት በኢሜይል ይላካል። የትዕዛዝዎ ገጽ ያዘዙትን እንጂ ስልክዎንና አድራሻዎን አያሳይም። የገጹን አድራሻ የሰጡት ሰው ሊከፍተው ይችላል።"],
      ["ኩኪ", "አንድ ኩኪ ቦርሳዎን፣ አንዱ ያስቀመጧቸውን ለ60 ቀናት ያስታውሳል። ሦስተኛው ለ30 ቀናት እንደገቡ ያቆይዎታል። የማስታወቂያ ወይም የመከታተያ ኩኪም ሆነ የውጭ ስክሪፕት የለም።"],
      ["የኔትወርክ አድራሻ", "የአይፒ አድራሻዎ አላግባብ መጠቀምን ለመከላከል ለጊዜው ብቻ ይያዛል፤ በመረጃ ቋቱ አይጻፍም። ጣቢያውን የሚያስተናግደው ድርጅት የራሱን መዝገብ ሊይዝ ይችላል።"],
      ["መረጃዎን መሰረዝ", "ይጠይቁን፤ መለያዎን፣ ትዕዛዞችዎንና የክፍያ ስክሪንሾቶቹን ከጣቢያው እንሰርዛለን። የግብይት ቁጥሩን ሁለት ጊዜ እንዳይጠቀሙበት ያለ ስምዎ እናቆየዋለን። መጠባበቂያ ቅጂዎች ረዘም ላለ ጊዜ ሊቆዩ ይችላሉ።"]] },
  },
};
