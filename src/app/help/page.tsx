"use client";
import Link from 'next/link';
import Image from 'next/image';
import styles from './page.module.css';
import { useTranslation } from "@/components/LanguageContext";

export default function HelpPage() {
  const { t } = useTranslation();

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Image 
          src="/rwanda-map.svg" 
          alt="Map Background" 
          width={600} 
          height={600} 
          className={styles.mapDeco} 
        />
        <div className={styles.headerInner}>
          <Link href="/" className={styles.backLink}>
            {t('backToLogin')}
          </Link>
          <h1 className={styles.title}>{t('helpPageTitle')}</h1>
          <p className={styles.subtitle}>
            {t('helpPageSub')}
          </p>
        </div>
      </header>

      <div className={styles.contentWrap}>
        <div className={styles.card}>
          
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              <span>🏥</span> {t('whatIsHMS')}
            </h2>
            <div className={styles.faqList}>
              <div className={styles.faqItem}>
                <h3 className={styles.faqQ}>{t('systemOverview')}</h3>
                <p className={styles.faqA}>
                  {t('systemOverviewA')}
                </p>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              <span>🔑</span> {t('accessLoginGuide')}
            </h2>
            <div className={styles.faqList}>
              <div className={styles.faqItem}>
                <h3 className={styles.faqQ}>{t('patientLoginQ')}</h3>
                <p className={styles.faqA}>
                  {t('patientLoginA')}
                </p>
              </div>
              <div className={styles.faqItem}>
                <h3 className={styles.faqQ}>{t('staffLoginQ')}</h3>
                <p className={styles.faqA}>
                  {t('staffLoginA')}
                </p>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              <span>📞</span> {t('emergencyContacts')}
            </h2>
            <p style={{ marginBottom: '1rem', opacity: 0.8 }}>
              {t('emergencyContactNote')}
            </p>
            <div className={styles.contactGrid}>
              <div className={styles.contactBox}>
                <div className={styles.contactIcon}>🚑</div>
                <div className={styles.contactNum}>114</div>
                <div className={styles.contactLbl}>{t('natHealthHotline')}</div>
              </div>
              <div className={styles.contactBox}>
                <div className={styles.contactIcon}>🚓</div>
                <div className={styles.contactNum}>912</div>
                <div className={styles.contactLbl}>{t('emergencyMedical')}</div>
              </div>
            </div>
          </section>

        </div>
      </div>
    </main>
  );
}
