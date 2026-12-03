import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

const LanguageSwitch = () => {
  const { i18n } = useTranslation();

  const toggleLanguage = () => {
    const newLang = i18n.language === 'en' ? 'gr' : 'en';
    localStorage.setItem('elpis-lang', newLang);
    i18n.changeLanguage(newLang);
  };

  const isEn = i18n.language === 'en';

  // Plain text instead of flag emoji: flags render as letters on Windows and some Android phones.
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleLanguage}
      className="font-semibold text-sm"
      aria-label={isEn ? 'Αλλαγή γλώσσας σε Ελληνικά' : 'Switch language to English'}
      lang={isEn ? 'el' : 'en'}
    >
      {isEn ? 'GR' : 'EN'}
    </Button>
  );
};

export default LanguageSwitch;
