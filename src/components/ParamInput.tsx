import React, { useState, useEffect } from 'react';

export const ParamInput = ({ 
 initialValue, 
 className = "", 
 onChange 
}: { 
 initialValue: string; 
 className?: string; 
 onChange?: (val: string) => void;
}) => {
 const [val, setVal] = useState(initialValue);

 useEffect(() => {
  setVal(initialValue);
 }, [initialValue]);

 const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const newVal = e.target.value;
  setVal(newVal);
  if (onChange) {
   onChange(newVal);
  }
 };

 return (
  <input 
   type="text" 
   value={val} 
   onChange={handleChange} 
   className={`bg-transparent text-right w-16 outline-none text-[#10B981] ${className}`} 
  />
 );
};
