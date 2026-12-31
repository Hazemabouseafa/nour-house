export const rights = {
  queue: ["مراجعة الإعلانات", "عرض العقود وتسلسل الملكية واتخاذ قرار النشر"],
  identity: ["التحقق من الهوية", "عرض بيانات الحسابات وصور البطاقة ومراجعتها"],
  featured: ["تمييز العقارات", "إضافة أو إزالة التمييز عن إعلان معتمد"],
  flags: ["معالجة البلاغات", "قراءة البلاغات وإتمام مراجعتها"],
  content: [
    "تخصيص الموقع",
    "نشر المحتوى وتعديل الفئات والتحكم في استقبال الطلبات",
  ],
  audit: ["سجل الإجراءات", "قراءة أحدث الإجراءات وأسماء منفّذيها"],
  sale: ["إتمام البيع", "تسجيل البيع النهائي للطلبات المسندة للموظف"],
  pay: ["تحصيل العمولة", "تسجيل الدفعات للصفقات المسندة للموظف"],
};
export const defaultsForStaff = ["queue", "identity", "flags", "sale", "pay"];
export const effective = (u) =>
  u?.permissions ?? (u?.role === "staff" ? defaultsForStaff : []);
export const can = (u, key) =>
  !!u &&
  !u.suspended &&
  Object.hasOwn(rights, key) &&
  (u.role === "admin" || effective(u).includes(key));
export const choices = (u) =>
  Object.keys(rights).filter(
    (k) => u.role === "staff" || !["sale", "pay"].includes(k),
  );
