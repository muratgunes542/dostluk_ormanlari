export function respondDatabaseError(scope:string,error:any,res:any){
 const message=String(error?.message||'');
 console.error(`[${scope}_DB] Request failed`,{code:error?.code,message});
 if(/no such table: demo_environment_settings/i.test(message))return res.status(503).json({error:'Bu DB’de 004_demo_environment migration’ı eksik; DEMO yönetim ayarı kullanılamıyor.'});
 if(/no such table: demo_purge_previews/i.test(message))return res.status(503).json({error:'Bu DB’de 005_demo_purge_previews migration’ı eksik; temizleme önizlemesi oluşturulamıyor.'});
 if(/no such table: activity_plans|no such table: audit_logs|no such column: .*is_active/i.test(message))return res.status(503).json({error:'Bu DB’de 003_management_and_scheduling migration’ı eksik; yönetim API’si bu şemayla çalışamaz.'});
 if(/no such column: .*data_status/i.test(message))return res.status(503).json({error:'Bu DB’de 002_rubric_data_status migration’ı eksik.'});
 return res.status(500).json({error:'Veritabanı isteği başarısız oldu. Sunucu logundaki SQL hata kaydını inceleyin.'});
}
